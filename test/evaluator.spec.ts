import { expect } from "chai";
import path from "node:path";
const { ethers } = require("ethers");
const { buildEvaluationBundle, getProfileInfo } = require("../backend/evaluator");

describe("backend evaluator", function () {
  const profilePath = path.join(process.cwd(), "profiles", "TextCls-v1.profile.json");
  const artifactsDir = path.join(process.cwd(), "backend", "artifacts");

  it("computes profile identifiers deterministically", function () {
    const infoA = getProfileInfo(profilePath);
    const infoB = getProfileInfo(profilePath);
    expect(infoA.profileId).to.equal(infoB.profileId);
    expect(infoA.profileSpecHash).to.equal(infoB.profileSpecHash);
  });

  it("creates a real AI evaluation bundle from a tiny text classifier", async function () {
    const wallet = ethers.Wallet.createRandom();
    const bundle = await buildEvaluationBundle({
      modelId: 1,
      metadataURI: "ipfs://meta.json",
      modelURI: "ipfs://model.onnx",
      nonce: 0,
      verifyingContract: ethers.ZeroAddress,
      chainId: 31337,
      evaluatorWallet: wallet,
      profilePath,
      artifactsDir,
    });

    expect(bundle.report.mode).to.equal("real-ai-sentiment-v1");
    expect(bundle.report.model.type).to.equal("pytorch_charhash_classifier");
    expect(bundle.report.model.version).to.equal("textcls-charhash-v2");
    expect(bundle.scores.acc_bps).to.be.greaterThanOrEqual(9000);
    expect(bundle.scores.rob_bps).to.be.greaterThanOrEqual(9000);
    expect(bundle.scores.cal_bps).to.be.greaterThanOrEqual(8000);
    expect(bundle.scores.overall_bps).to.be.greaterThanOrEqual(9000);
    expect(bundle.tierLabel).to.equal("GOLD");
    expect(bundle.evalHash).to.match(/^0x[a-fA-F0-9]{64}$/);
    expect(bundle.signature).to.match(/^0x[a-fA-F0-9]+$/);
    expect(bundle.aiArtifacts.checkpoint).to.be.a("string");
  });
});