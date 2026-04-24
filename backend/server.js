const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");
const { ethers } = require("ethers");
const { buildEvaluationBundle } = require("./evaluator");

const PORT = Number(process.env.PORT || 8080);
const ROOT = path.join(__dirname, "..");
const FRONTEND_DIST_DIR = path.join(ROOT, "frontend", "dist");
const BACKEND_CONFIG_PATH = path.join(__dirname, "config.local.json");
const FRONTEND_CONFIG_PATH = path.join(ROOT, "frontend", "config.local.json");

const REGISTRY_ABI = [
  "function getModelSummary(uint256 modelId) view returns (address submitter,string metadataURI,string modelURI,bytes32 profileId,bytes32 profileSpecHash,bytes32 evalHash,uint16 acc_bps,uint16 rob_bps,uint16 cal_bps,uint16 fair_bps,uint16 overall_bps,uint8 tier,uint8 status,uint256 nonce,uint64 evaluatedAt,uint256 certTokenId)",
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload, null, 2));
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (error) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function serveFile(res, filePath, contentType) {
  try {
    const content = await fsp.readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  } catch {
    json(res, 404, { error: "File not found" });
  }
}

function guessContentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json; charset=utf-8";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

async function serveFrontendAsset(res, pathname) {
  if (!fs.existsSync(FRONTEND_DIST_DIR)) {
    return json(res, 500, {
      error: "React frontend is not built yet. Run `npm run frontend:build` or `npm run app` first.",
    });
  }

  const normalizedPath = pathname === "/" ? "/index.html" : pathname;
  const requestedFile = path.normalize(path.join(FRONTEND_DIST_DIR, normalizedPath));
  const safePrefix = path.normalize(FRONTEND_DIST_DIR + path.sep);
  if (!requestedFile.startsWith(safePrefix) && requestedFile !== path.join(FRONTEND_DIST_DIR, "index.html")) {
    return json(res, 400, { error: "Invalid asset path" });
  }

  if (fs.existsSync(requestedFile) && fs.statSync(requestedFile).isFile()) {
    return serveFile(res, requestedFile, guessContentType(requestedFile));
  }

  return serveFile(res, path.join(FRONTEND_DIST_DIR, "index.html"), "text/html; charset=utf-8");
}

function buildEvaluatorWallet(config, provider) {
  const derivationPath = `m/44'/60'/0'/0/${config.evaluatorIndex}`;
  const wallet = ethers.HDNodeWallet.fromPhrase(config.devMnemonic, undefined, derivationPath).connect(provider);
  if (wallet.address.toLowerCase() !== config.evaluatorAddress.toLowerCase()) {
    throw new Error("Derived evaluator address does not match deployed evaluator address");
  }
  return wallet;
}

async function handleEvaluate(res, body) {
  if (!fs.existsSync(BACKEND_CONFIG_PATH)) {
    return json(res, 500, {
      error: "Missing backend/config.local.json. Run `npm run deploy` against a local Hardhat node first.",
    });
  }

  const modelId = Number(body.modelId);
  if (!Number.isInteger(modelId) || modelId <= 0) {
    return json(res, 400, { error: "modelId must be a positive integer" });
  }

  try {
    const config = readJson(BACKEND_CONFIG_PATH);
    const provider = new ethers.JsonRpcProvider(config.rpcUrl);
    const registry = new ethers.Contract(config.registryAddress, REGISTRY_ABI, provider);
    const summary = await registry.getModelSummary(modelId);

    const metadataURI = summary[1];
    const modelURI = summary[2];
    const nonce = summary[13];

    const evaluatorWallet = buildEvaluatorWallet(config, provider);
    const bundle = await buildEvaluationBundle({
      modelId,
      metadataURI,
      modelURI,
      nonce,
      verifyingContract: config.registryAddress,
      chainId: config.chainId,
      evaluatorWallet,
      profilePath: config.profilePath,
      artifactsDir: config.artifactsDir,
    });

    await fsp.mkdir(config.artifactsDir, { recursive: true });
    const artifactPath = path.join(config.artifactsDir, `evaluation-model-${modelId}.json`);
    await fsp.writeFile(artifactPath, JSON.stringify(bundle, null, 2));

    return json(res, 200, {
      ok: true,
      artifactPath,
      bundle,
    });
  } catch (error) {
    return json(res, 500, { error: error.message || "Failed to evaluate model" });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    return json(res, 200, { ok: true, service: "veriml-course-mvp-backend" });
  }

  if (req.method === "GET" && url.pathname === "/api/config") {
    if (!fs.existsSync(FRONTEND_CONFIG_PATH)) {
      return json(res, 500, {
        error: "Missing frontend/config.local.json. Run `npm run deploy` first.",
      });
    }
    return json(res, 200, readJson(FRONTEND_CONFIG_PATH));
  }

  if (req.method === "POST" && url.pathname === "/api/evaluate") {
    try {
      const body = await readBody(req);
      return await handleEvaluate(res, body);
    } catch (error) {
      return json(res, 400, { error: error.message || "Bad request" });
    }
  }

  if (req.method === "GET") {
    return serveFrontendAsset(res, url.pathname);
  }

  return json(res, 404, { error: "Not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`VeriML app server running at http://127.0.0.1:${PORT}`);
});