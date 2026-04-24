import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";

const CONTRACT_ABI = {
  registry: [
    "function submitModel(string metadataURI, string modelURI) returns (uint256)",
    "function nextModelId() view returns (uint256)",
    "function postEvaluation(uint256 modelId, bytes32 profileId, bytes32 profileSpecHash, bytes32 evalHash, (uint16 acc_bps, uint16 rob_bps, uint16 cal_bps, uint16 fair_bps, uint16 overall_bps) scores, uint8 tier, uint256 nonce, uint256 deadline, bytes signature)",
    "function mintCertification(uint256 modelId) returns (uint256)",
    "function getModelSummary(uint256 modelId) view returns (address submitter,string metadataURI,string modelURI,bytes32 profileId,bytes32 profileSpecHash,bytes32 evalHash,uint16 acc_bps,uint16 rob_bps,uint16 cal_bps,uint16 fair_bps,uint16 overall_bps,uint8 tier,uint8 status,uint256 nonce,uint64 evaluatedAt,uint256 certTokenId)",
  ],
};

const TIER_NAMES = ["NONE", "BRONZE", "SILVER", "GOLD"];
const STATUS_NAMES = ["SUBMITTED", "EVALUATED", "CERTIFIED"];

const emptySummary = "No model loaded.";
const emptyTxLog = "No transactions yet.";

function App() {
  const [appConfig, setAppConfig] = useState(null);
  const [browserProvider, setBrowserProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [walletAddress, setWalletAddress] = useState("Not connected");
  const [status, setStatus] = useState({ kind: "info", message: "Loading app config…" });
  const [metadataURI, setMetadataURI] = useState("ipfs://demo-model-metadata.json");
  const [modelURI, setModelURI] = useState("ipfs://demo-model.onnx");
  const [modelIdInput, setModelIdInput] = useState("");
  const [evaluationSummary, setEvaluationSummary] = useState("No evaluation yet.");
  const [reportJson, setReportJson] = useState("No report yet.");
  const [txLog, setTxLog] = useState(emptyTxLog);
  const [modelSummary, setModelSummary] = useState(emptySummary);
  const [currentEvaluation, setCurrentEvaluation] = useState(null);

  const registry = useMemo(() => {
    if (!appConfig || !signer) return null;
    return new ethers.Contract(appConfig.registryAddress, CONTRACT_ABI.registry, signer);
  }, [appConfig, signer]);

  useEffect(() => {
    async function loadConfig() {
      try {
        const response = await fetch("/api/config");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to load config");
        setAppConfig(payload);
        setStatus({ kind: "info", message: "Config loaded. Connect your wallet to continue." });
      } catch (error) {
        setStatus({ kind: "error", message: error.message });
      }
    }
    loadConfig();
  }, []);

  const appendTxLog = (message) => {
    setTxLog((previous) => {
      if (previous === emptyTxLog) return message;
      return `${previous}\n\n${message}`;
    });
  };

  const requireWallet = () => {
    if (!window.ethereum) {
      throw new Error("MetaMask or another EIP-1193 wallet is required.");
    }
  };

  const switchToLocalhost = async () => {
    requireWallet();
    if (!appConfig) throw new Error("Config not loaded yet.");
    const chainIdHex = `0x${Number(appConfig.chainId).toString(16)}`;
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: chainIdHex }],
      });
      setStatus({ kind: "success", message: "Switched to local Hardhat network." });
    } catch (error) {
      if (error.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chainIdHex,
            chainName: "Hardhat Localhost",
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: [appConfig.rpcUrl],
          }],
        });
        setStatus({ kind: "success", message: "Local Hardhat network added to wallet." });
        return;
      }
      throw error;
    }
  };

  const connectWallet = async () => {
    requireWallet();
    const provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    const nextSigner = await provider.getSigner();
    setBrowserProvider(provider);
    setSigner(nextSigner);
    setWalletAddress(await nextSigner.getAddress());
    setStatus({ kind: "success", message: "Wallet connected. You can now submit and evaluate a model." });
  };

  const refreshModel = async (overrideModelId) => {
    if (!registry) return;
    const modelId = Number(overrideModelId ?? modelIdInput);
    if (!Number.isInteger(modelId) || modelId <= 0) return;

    const summary = await registry.getModelSummary(modelId);
    setModelSummary(
      JSON.stringify(
        {
          submitter: summary[0],
          metadataURI: summary[1],
          modelURI: summary[2],
          profileId: summary[3],
          profileSpecHash: summary[4],
          evalHash: summary[5],
          scores: {
            acc_bps: Number(summary[6]),
            rob_bps: Number(summary[7]),
            cal_bps: Number(summary[8]),
            fair_bps: Number(summary[9]),
            overall_bps: Number(summary[10]),
          },
          tier: TIER_NAMES[Number(summary[11])] || String(summary[11]),
          status: STATUS_NAMES[Number(summary[12])] || String(summary[12]),
          nonce: String(summary[13]),
          evaluatedAt: String(summary[14]),
          certTokenId: String(summary[15]),
        },
        null,
        2
      )
    );
  };

  const submitModel = async () => {
    if (!registry) throw new Error("Connect wallet first.");
    if (!metadataURI.trim() || !modelURI.trim()) throw new Error("Metadata URI and model URI are required.");

    setStatus({ kind: "info", message: "Submitting model on-chain…" });
    const tx = await registry.submitModel(metadataURI.trim(), modelURI.trim());
    appendTxLog(`submitModel tx: ${tx.hash}`);
    await tx.wait();
    const nextModelId = await registry.nextModelId();
    const modelId = Number(nextModelId) - 1;
    setModelIdInput(String(modelId));
    setStatus({ kind: "success", message: `Model ${modelId} submitted successfully.` });
    await refreshModel(modelId);
  };

  const evaluateModel = async () => {
    const modelId = Number(modelIdInput);
    if (!Number.isInteger(modelId) || modelId <= 0) throw new Error("Enter a valid model ID.");

    setStatus({ kind: "info", message: "Running the real AI evaluator on the backend…" });
    const response = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modelId }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Evaluation failed");

    setCurrentEvaluation(payload.bundle);
    setEvaluationSummary(
      JSON.stringify(
        {
          modelId,
          tier: payload.bundle.tierLabel,
          evalHash: payload.bundle.evalHash,
          scores: payload.bundle.scores,
          aiArtifacts: payload.bundle.aiArtifacts,
          deadline: payload.bundle.deadline,
          signature: payload.bundle.signature,
        },
        null,
        2
      )
    );
    setReportJson(JSON.stringify(payload.bundle.report, null, 2));
    setStatus({ kind: "success", message: `Evaluation generated: ${payload.bundle.tierLabel}.` });
  };

  const postEvaluation = async () => {
    if (!registry) throw new Error("Connect wallet first.");
    if (!currentEvaluation) throw new Error("Generate an evaluation first.");

    const modelId = Number(modelIdInput);
    setStatus({ kind: "info", message: "Posting signed evaluation on-chain…" });

    const scores = currentEvaluation.scores;
    const tx = await registry.postEvaluation(
      modelId,
      currentEvaluation.profileId,
      currentEvaluation.profileSpecHash,
      currentEvaluation.evalHash,
      [scores.acc_bps, scores.rob_bps, scores.cal_bps, scores.fair_bps, scores.overall_bps],
      currentEvaluation.tier,
      BigInt(currentEvaluation.nonce),
      BigInt(currentEvaluation.deadline),
      currentEvaluation.signature
    );
    appendTxLog(`postEvaluation tx: ${tx.hash}`);
    await tx.wait();
    setStatus({ kind: "success", message: "Evaluation stored on-chain." });
    await refreshModel();
  };

  const mintCertification = async () => {
    if (!registry) throw new Error("Connect wallet first.");
    const modelId = Number(modelIdInput);
    if (!Number.isInteger(modelId) || modelId <= 0) throw new Error("Enter a valid model ID.");

    setStatus({ kind: "info", message: "Minting certification NFT…" });
    const tx = await registry.mintCertification(modelId);
    appendTxLog(`mintCertification tx: ${tx.hash}`);
    await tx.wait();
    setStatus({ kind: "success", message: "Certification NFT minted." });
    await refreshModel();
  };

  const runAction = (action) => async () => {
    try {
      await action();
    } catch (error) {
      setStatus({ kind: "error", message: error.message || String(error) });
    }
  };

  return (
    <div className="container">
      <header className="hero">
        <p className="eyebrow">EECE 571G Course MVP</p>
        <h1>VeriML: Verifiable AI Model Certification</h1>
        <p>
          Submit a model, run a real tiny AI evaluation pipeline, post the signed result on-chain, and mint a certification NFT.
        </p>
      </header>

      <section className="card">
        <h2>1. Wallet &amp; Network</h2>
        <div className="actions">
          <button onClick={runAction(connectWallet)}>Connect Wallet</button>
          <button onClick={runAction(switchToLocalhost)}>Switch to Localhost 31337</button>
        </div>
        <div className="grid two-col">
          <div>
            <label>Connected account</label>
            <div className="value">{walletAddress}</div>
          </div>
          <div>
            <label>Registry contract</label>
            <div className="value">{appConfig?.registryAddress || "Loading…"}</div>
          </div>
        </div>
        <p className={`status ${status.kind}`}>{status.message}</p>
      </section>

      <section className="card">
        <h2>2. Submit Model</h2>
        <div className="grid two-col">
          <div>
            <label htmlFor="metadataURI">Metadata URI</label>
            <input id="metadataURI" value={metadataURI} onChange={(e) => setMetadataURI(e.target.value)} />
          </div>
          <div>
            <label htmlFor="modelURI">Model URI</label>
            <input id="modelURI" value={modelURI} onChange={(e) => setModelURI(e.target.value)} />
          </div>
        </div>
        <div className="actions">
          <button onClick={runAction(submitModel)}>Submit Model On-Chain</button>
        </div>
      </section>

      <section className="card">
        <h2>3. Evaluate Model</h2>
        <div className="grid two-col">
          <div>
            <label htmlFor="modelIdInput">Model ID</label>
            <input
              id="modelIdInput"
              type="number"
              min="1"
              placeholder="1"
              value={modelIdInput}
              onChange={(e) => setModelIdInput(e.target.value)}
            />
          </div>
        </div>

        <div className="actions">
          <button onClick={runAction(evaluateModel)}>Run AI Evaluation</button>
        </div>

        <div className="grid two-col">
          <div>
            <label>Evaluation summary</label>
            <pre className="panel">{evaluationSummary}</pre>
          </div>
          <div>
            <label>Evaluation report JSON</label>
            <pre className="panel">{reportJson}</pre>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>4. Post Evaluation &amp; Mint Certification</h2>
        <div className="actions wrap">
          <button onClick={runAction(postEvaluation)}>Post Evaluation On-Chain</button>
          <button onClick={runAction(mintCertification)}>Mint Certification NFT</button>
          <button onClick={runAction(() => refreshModel())}>Refresh Model Status</button>
        </div>
        <div className="grid two-col">
          <div>
            <label>Latest transaction log</label>
            <pre className="panel">{txLog}</pre>
          </div>
          <div>
            <label>On-chain model summary</label>
            <pre className="panel">{modelSummary}</pre>
          </div>
        </div>
      </section>

      <footer className="footer-note">
        <p>
          {browserProvider ? "React + Web3 frontend connected." : "Frontend is ready. Connect wallet to continue."}
        </p>
      </footer>
    </div>
  );
}

export default App;