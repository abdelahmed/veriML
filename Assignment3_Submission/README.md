# VeriML Course MVP

This repository now contains a runnable **course-project MVP** for a verifiable AI model certification workflow.

## What the implemented MVP does

The running system follows this flow:

1. A user submits model metadata on-chain.
2. A local evaluator service runs a **real tiny PyTorch text-classification model** on a held-out dataset.
3. The evaluator hashes the report and signs an **EIP-712** attestation.
4. The `ModelRegistry` contract verifies the authorized evaluator signature.
5. The evaluation is stored on-chain.
6. A certification NFT is minted for eligible models.

This gives you a complete, demoable DApp with:

- Solidity smart contracts
- Hardhat deployment + tests
- A local evaluator backend
- A **React + Vite + Web3** frontend for submit/evaluate/mint
- Profile-based scoring and tiering

> Note: the docs folder also contains a broader zkAI / zkML project direction and Assignment 2 whitepaper. The runnable code in this repo is the **course-safe MVP implementation** built on cryptographic evaluator attestations.

## Implemented components

- `contracts/` — verifier, registry, and certification NFT contracts
- `backend/` — local evaluator API and static file server
- `frontend/` — React/Vite frontend for wallet connection and contract actions
- `profiles/` — evaluation profile spec
- `scripts/` — local deployment script that also writes app config
- `test/` — contract tests and evaluator tests
- `docs/` — design docs, whitepaper, and wireframe

## Quickstart

### 1) Install dependencies
```bash
npm install
npm install --prefix frontend
```

### 2) Compile and test
```bash
npm run build
npm test
```

### 3) Start a local blockchain
```bash
npm run node
```

### 4) Deploy contracts and write local app config
In a new terminal:
```bash
npm run deploy
```

### 5) Start the app server
In another terminal:
```bash
npm run app
```

### 6) Open the UI
Visit:
```text
http://127.0.0.1:8080
```

## Demo flow

1. Connect MetaMask to local Hardhat network.
2. Submit a model using any metadata URI and model URI.
3. Run the backend AI evaluation for the submitted model.
4. Post the signed evaluation on-chain.
5. Mint the certification NFT.

## Scripts

- `npm run build` — compile contracts
- `npm test` — run test suite
- `npm run node` — start Hardhat local node
- `npm run deploy` — deploy to local node and write config files
- `npm run deploy:hardhat` — deploy to ephemeral in-process Hardhat network
- `npm run frontend:dev` — run the React/Vite frontend in development mode
- `npm run frontend:build` — build the React frontend
- `npm run app` — build the React frontend and run evaluator API + static app server

## Notes

- The evaluator is a **tiny real AI evaluator** built with PyTorch for course-project purposes.
- It trains a lightweight bag-of-words sentiment classifier and computes real accuracy, robustness, and calibration metrics.
- The signature flow is real and verified on-chain.
- The tier thresholds come from `profiles/TextCls-v1.profile.json`.

## Folder structure

- `contracts/` — Solidity contracts
- `backend/` — local API + evaluation logic
- `frontend/` — React frontend
- `test/` — Hardhat tests
- `scripts/` — deployment scripts
- `profiles/` — certification profiles
- `docs/` — design docs, whitepaper, and wireframe
