# VeriML Course Submission Alignment Note

## Recommended submission story

For the **coding portion**, present the implemented project as:

> **VeriML: a verifiable AI model certification protocol that converts off-chain evaluation results into on-chain, tamper-evident attestations and certification NFTs.**

This is the story that most accurately matches the code in this repository.

---

## What is actually implemented

### On-chain
- `ModelRegistry.sol`
  - accepts model submissions
  - accepts signed evaluator attestations
  - stores evaluation hashes, scores, tiers, and status
  - supports certification minting

- `EvaluatorVerifier.sol`
  - verifies EIP-712 signatures
  - enforces an evaluator allowlist
  - supports replay protection through nonce handling in the registry

- `CertificationNFT.sol`
  - mints a portable certification NFT for eligible models

### Off-chain
- deterministic evaluator backend in `backend/evaluator.js`
- local HTTP app server in `backend/server.js`
- browser frontend in `frontend/`
- deployment/config pipeline in `scripts/deploy.ts`

### Tested
- happy-path submit/evaluate/mint flow
- expired attestation rejection
- unauthorized evaluator rejection
- replay rejection
- non-certifiable tier rejection

---

## What should be presented as future work

To avoid mismatch with the implementation, present the following as **future work**, not as already built:

- zero-knowledge proof verification for ML inference
- generalized zkML pipeline
- fully decentralized evaluator marketplace
- production-scale privacy-preserving inference
- advanced token economy implementation

---

## Recommended pitch for demo and report

Use this pitch:

> VeriML solves the problem of unverifiable AI evaluation claims. Instead of trusting screenshots, dashboards, or manually issued reports, the system hashes an evaluation report, has an authorized evaluator sign it using EIP-712, verifies that attestation on-chain, stores the result in a registry, and mints a certification NFT if the model is eligible.

This pitch is technically accurate and aligns directly with the code.

---

## Why this still fits the course well

The course project requirements emphasize a runnable blockchain application with:

- smart contracts
- tests
- frontend/Web3 integration
- an application idea with meaningful functionality

VeriML satisfies those requirements because it includes:

- a complete contract system
- an off-chain evaluation service
- an on-chain attestation workflow
- a user-facing DApp
- a meaningful AI + blockchain use case

---

## Demo sequence to use

1. Start the local Hardhat node.
2. Deploy the contracts and generate local config.
3. Open the frontend and connect MetaMask.
4. Submit a model.
5. Generate an evaluation bundle from the backend.
6. Post the signed attestation on-chain.
7. Mint the certification NFT.
8. Show the final certified model state.

---

## Best-practice presentation framing

### Do say
- “verifiable AI certification”
- “signed evaluator attestations”
- “tamper-evident evaluation registry”
- “NFT-based portable certification”
- “future extension toward zkML / proof-backed inference”

### Do not say
- “we fully implemented zkML inference proofs”
- “the contract verifies zero-knowledge proofs today”
- “the system already hides model weights cryptographically”

---

## Final recommendation

For grading alignment, the safest approach is:

- submit the **implemented project** as **VeriML**,
- treat **zkAI / zkML** as the longer-term research direction,
- use the current codebase as the primary artifact for the coding portion.

That keeps the story honest, technically strong, and consistent with the repo.