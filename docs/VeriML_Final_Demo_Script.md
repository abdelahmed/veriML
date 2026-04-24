# VeriML Final Demo Script

This is the recommended script for the **final project demo recording**.

## Recommended recording length
- **6 to 10 minutes** is ideal

## Tools to use
- QuickTime screen recording, OBS, or Zoom screen share recording
- Keep **three terminals** open before recording
- Keep MetaMask installed and ready

## Recording structure

### 1. Opening introduction (20–40 seconds)
Say:

> "This is VeriML, our EECE 571G course project. VeriML is a verifiable AI model certification DApp. It lets a user submit a model, generate an evaluator-backed AI assessment, store the certified result on-chain, and mint a certification NFT."

### 2. Brief architecture explanation (30–45 seconds)
Show the repo and say:

> "The project includes Solidity smart contracts, a React/Web3 frontend, a backend evaluator service, a small real AI evaluation pipeline, and Hardhat tests."

Mention these components briefly:
- `contracts/`
- `frontend/`
- `backend/`
- `test/`

### 3. Show test evidence (20–40 seconds)
Run or show:

```bash
npm test
```

Say:

> "The tests cover the main happy path and important failure cases such as expired attestations, unauthorized evaluators, replay attempts, and non-certifiable mint attempts."

### 4. Start local blockchain (10–20 seconds)
In terminal 1:

```bash
npm run node
```

### 5. Deploy the contracts (15–30 seconds)
In terminal 2:

```bash
npm run deploy
```

Point out that deployment writes config files for the frontend and backend.

### 6. Start the application (15–30 seconds)
In terminal 3:

```bash
npm run app
```

Then open:

```text
http://127.0.0.1:8080
```

### 7. Wallet connection (20–30 seconds)
In the browser:
- click **Connect Wallet**
- click **Switch to Localhost 31337**

Say:

> "The dApp connects to the local Hardhat blockchain through MetaMask."

### 8. Submit a model (20–40 seconds)
Use the default example fields or similar demo values:
- metadata URI
- model URI

Click **Submit Model On-Chain**.

Say:

> "This stores a new model entry in the on-chain registry and gives us a model ID."

### 9. Run AI evaluation (30–60 seconds)
Enter the model ID and click **Run AI Evaluation**.

Explain:

> "The backend runs a small real PyTorch text-classification evaluator, computes accuracy, robustness, and calibration metrics, builds an evaluation report, hashes it, and signs the result using EIP-712."

Point to:
- evaluation summary
- report JSON

### 10. Post evaluation on-chain (20–40 seconds)
Click **Post Evaluation On-Chain**.

Say:

> "Now the signed evaluator attestation is verified on-chain and the score breakdown is stored in the registry contract."

### 11. Mint the certification NFT (20–40 seconds)
Click **Mint Certification NFT**.

Say:

> "If the evaluated tier is certifiable, the registry can mint a portable certification NFT."

### 12. Show final state (20–40 seconds)
Click **Refresh Model Status** and show:
- final model status
- score breakdown
- tier
- NFT token ID

Say:

> "This demonstrates the full VeriML workflow: off-chain evaluation, cryptographic attestation, on-chain verification, and NFT-based certification."

### 13. Closing (15–25 seconds)
End with:

> "In summary, VeriML uses blockchain as a trust layer for AI certification. The current prototype is a course-project MVP, and future work includes richer evaluator networks, more certification profiles, and stronger cryptographic verification methods."

## Demo preparation checklist

- [ ] `npm install` completed
- [ ] `npm install --prefix frontend` completed
- [ ] `npm test` passes
- [ ] MetaMask installed
- [ ] Hardhat network added or ready to add
- [ ] browser can open `http://127.0.0.1:8080`
- [ ] terminals arranged cleanly before recording
- [ ] no sensitive tabs or personal info visible

## Backup plan if something fails during recording

If the live run fails:
- show `docs/assignment3_test_output.txt`
- show `docs/assignment3_gas_metrics.json`
- explain the intended workflow using the wireframe and technical note

But ideally, record the real working flow live.