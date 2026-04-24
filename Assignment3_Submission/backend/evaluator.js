const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { ethers } = require("ethers");

const execFileAsync = promisify(execFile);

const TYPES = {
  EvalAttestation: [
    { name: "modelId", type: "uint256" },
    { name: "profileId", type: "bytes32" },
    { name: "profileSpecHash", type: "bytes32" },
    { name: "evalHash", type: "bytes32" },
    { name: "acc_bps", type: "uint16" },
    { name: "rob_bps", type: "uint16" },
    { name: "cal_bps", type: "uint16" },
    { name: "fair_bps", type: "uint16" },
    { name: "overall_bps", type: "uint16" },
    { name: "tier", type: "uint8" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

const TIER_LABELS = ["NONE", "BRONZE", "SILVER", "GOLD"];
const PYTHON_EVALUATOR_PATH = path.join(__dirname, "ml_real_evaluator.py");

function stableStringify(obj) {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(",")}]`;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

function keccakJson(jsonObj) {
  return ethers.keccak256(ethers.toUtf8Bytes(stableStringify(jsonObj)));
}

function loadProfile(profilePath) {
  return JSON.parse(fs.readFileSync(profilePath, "utf8"));
}

function getProfileInfo(profilePath) {
  const profile = loadProfile(profilePath);
  const profileId = ethers.keccak256(ethers.toUtf8Bytes(profile.profileId));
  const profileSpecHash = keccakJson(profile);
  return { profile, profileId, profileSpecHash };
}

async function runRealAIEvaluation({ modelId, metadataURI, modelURI, profilePath, artifactsDir }) {
  const { stdout } = await execFileAsync(
    "python3",
    [
      PYTHON_EVALUATOR_PATH,
      "--model-id",
      String(modelId),
      "--metadata-uri",
      metadataURI,
      "--model-uri",
      modelURI,
      "--profile-path",
      profilePath,
      "--artifacts-dir",
      artifactsDir,
    ],
    { maxBuffer: 10 * 1024 * 1024 }
  );
  return JSON.parse(stdout);
}

function computeTier(profile, scores) {
  const accuracy = scores.acc_bps / 10000;
  const robustness = scores.rob_bps / 10000;
  const calibration = scores.cal_bps / 10000;
  const overall = scores.overall_bps / 10000;

  const bronzeMin = profile.tierThresholds.BRONZE.overall_min;
  const silverMin = profile.tierThresholds.SILVER.overall_min;
  const gold = profile.tierThresholds.GOLD;

  if (
    overall >= gold.overall_min &&
    accuracy >= gold.perMetricMin.accuracy &&
    robustness >= gold.perMetricMin.robustness &&
    calibration >= gold.perMetricMin.calibration
  ) {
    return { value: 3, label: "GOLD" };
  }
  if (overall >= silverMin) return { value: 2, label: "SILVER" };
  if (overall >= bronzeMin) return { value: 1, label: "BRONZE" };
  return { value: 0, label: "NONE" };
}

function buildReport({ modelId, metadataURI, modelURI, profile, scores, tierLabel }) {
  return {
    version: "1.0",
    mode: "real-ai-sentiment-v1",
    generatedAt: new Date().toISOString(),
    modelId: Number(modelId),
    metadataURI,
    modelURI,
    benchmark: {
      profileId: profile.profileId,
      task: profile.task,
      dataset: profile.benchmark.dataset,
      split: profile.benchmark.split,
    },
    metrics: {
      accuracy: scores.acc_bps / 10000,
      robustness: scores.rob_bps / 10000,
      calibration: scores.cal_bps / 10000,
      fairness: scores.fair_bps / 10000,
    },
    overall: scores.overall_bps / 10000,
    tier: tierLabel,
    notes: [
      "Course MVP deterministic evaluator",
      "Report hash is stable-stringified and signed with EIP-712",
    ],
  };
}

async function buildEvaluationBundle({
  modelId,
  metadataURI,
  modelURI,
  nonce,
  verifyingContract,
  chainId,
  evaluatorWallet,
  profilePath,
  artifactsDir = path.join(__dirname, "artifacts"),
}) {
  const { profile, profileId, profileSpecHash } = getProfileInfo(profilePath);
  const aiEvaluation = await runRealAIEvaluation({
    modelId,
    metadataURI,
    modelURI,
    profilePath,
    artifactsDir,
  });
  const scores = aiEvaluation.scores;
  const tier = computeTier(profile, scores);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const report = {
    ...aiEvaluation.report,
    benchmark: {
      ...aiEvaluation.report.benchmark,
      profileId: profile.profileId,
      task: profile.task,
    },
    tier: tier.label,
  };
  const evalHash = keccakJson(report);

  const domain = {
    name: "VeriML",
    version: "1",
    chainId: Number(chainId),
    verifyingContract,
  };

  const message = {
    modelId: BigInt(modelId),
    profileId,
    profileSpecHash,
    evalHash,
    acc_bps: scores.acc_bps,
    rob_bps: scores.rob_bps,
    cal_bps: scores.cal_bps,
    fair_bps: scores.fair_bps,
    overall_bps: scores.overall_bps,
    tier: tier.value,
    nonce: BigInt(nonce),
    deadline: BigInt(deadline),
  };

  const signature = await evaluatorWallet.signTypedData(domain, TYPES, message);

  return {
    report,
    domain,
    types: TYPES,
    profileName: profile.profileId,
    profileId,
    profileSpecHash,
    evalHash,
    scores,
    tier: tier.value,
    tierLabel: tier.label,
    aiArtifacts: aiEvaluation.artifacts,
    nonce: String(nonce),
    deadline: String(deadline),
    signature,
    message: {
      modelId: String(modelId),
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: scores.acc_bps,
      rob_bps: scores.rob_bps,
      cal_bps: scores.cal_bps,
      fair_bps: scores.fair_bps,
      overall_bps: scores.overall_bps,
      tier: tier.value,
      nonce: String(nonce),
      deadline: String(deadline),
    },
  };
}

module.exports = {
  TYPES,
  TIER_LABELS,
  stableStringify,
  keccakJson,
  getProfileInfo,
  computeTier,
  buildEvaluationBundle,
  runRealAIEvaluation,
};