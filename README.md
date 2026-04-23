# VeriML — Verifiable AI Model Certification (EECE 571G Project)

VeriML is a blockchain-based project for **verifiable AI model certification**.
It combines off-chain AI evaluation with on-chain cryptographic verification so that certification claims are tamper-evident, auditable, and portable.

---

## Project Summary

The implemented MVP supports the following end-to-end flow:

1. A user submits model metadata and model URI on-chain.
2. A backend evaluator runs a small real PyTorch classifier and computes metrics.
3. The evaluator creates an EIP-712 signed attestation for the evaluation result.
4. Smart contracts verify the signature and store evaluation data on-chain.
5. Eligible models can mint a certification NFT.

This repository includes:

- Solidity smart contracts
- Hardhat deployment and tests
- React + Vite + Web3 frontend
- Node.js backend evaluator service
- Assignment documents and final project deliverables

---

## Smart Contract Architecture

- `contracts/ModelRegistry.sol`  
  Main protocol contract (submission, evaluation posting, certification status)

- `contracts/EvaluatorVerifier.sol`  
  Evaluator allowlist + EIP-712 signature verification

- `contracts/CertificationNFT.sol`  
  NFT certificate minting for certified models

- `contracts/VeriMLToken.sol`  
  ERC20 token model aligned with whitepaper allocation

State transition in registry:

`SUBMITTED -> EVALUATED -> CERTIFIED`

---

## Tech Stack

- Solidity `0.8.x`
- Hardhat + Ethers.js
- React + Vite
- Node.js backend
- Python + PyTorch evaluator

---

## Local Setup

### 1) Install dependencies

```bash
npm install
npm install --prefix frontend
```

### 2) Compile contracts

```bash
npm run build
```

### 3) Run tests

```bash
npm test
```

### 4) Start local chain

```bash
npm run node
```

### 5) Deploy contracts (new terminal)

```bash
npm run deploy
```

### 6) Run app server (new terminal)

```bash
npm run app
```

### 7) Open dApp

```text
http://127.0.0.1:8080
```

---

## NPM Scripts

- `npm run build` — compile contracts
- `npm test` — run test suite
- `npm run node` — start Hardhat node
- `npm run deploy` — deploy contracts to localhost and write app config
- `npm run deploy:hardhat` — deploy in local in-memory Hardhat network
- `npm run frontend:dev` — run frontend in dev mode
- `npm run frontend:build` — build frontend assets
- `npm run app` — build frontend and run backend server

---

## Test & Evidence Artifacts

- `docs/assignment3_test_output.txt` — latest test run output
- `docs/assignment3_gas_metrics.json` — gas usage report

Current suite includes:

- protocol flow tests
- failure/negative path tests
- evaluator integration tests
- tokenomics tests (`test/token.spec.ts`)

---

## Key Documents (Submission Artifacts)

### Assignment 3

- `docs/VeriML_Assignment3_Technical_Note.pdf`
- `docs/VeriML_Assignment3_Wireframe.pdf`
- `Assignment3_Submission.zip`

### Final Project

- `docs/VeriML_Final_Project_Report.pdf`
- `docs/VeriML_Project_Presentation_Slides.pdf`
- `docs/VeriML_Assignment2_Whitepaper.pdf`
- `docs/VeriML_Final_Demo_Script.md`

---

## Repository Structure

- `contracts/` — Solidity contracts
- `test/` — Hardhat tests
- `backend/` — evaluator/API logic
- `frontend/` — React dApp
- `scripts/` — deployment + utility scripts
- `profiles/` — evaluation profile specs
- `docs/` — reports, slides, wireframes, whitepaper, evidence
- `Assignment3_Submission/` — packaged Assignment 3 hand-in folder

---

## Notes

- This is a **course-project MVP**, not production infrastructure.
- The evaluator is real but intentionally lightweight for reproducibility.
- On-chain verification and replay protections are implemented and tested.
- Full zkML proof system and governance mechanics are planned future work.
# veriML
