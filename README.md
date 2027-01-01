# VeriML: Verifiable AI Model Certification

VeriML records AI model evaluation results on-chain as signed attestations. An authorized
off-chain evaluator scores a model and signs the result as EIP-712 typed data; the
`ModelRegistry` contract verifies the signature, stores the scores and certification tier,
and lets an eligible model mint a certification NFT. It is a local Hardhat prototype with
Solidity contracts, a Node.js backend, a small PyTorch evaluator, and a React/Vite frontend.

![VeriML architecture](docs/architecture.png)

*System architecture (Figure 1 of the [project report](docs/VeriML_Final_Project_Report.pdf)).*

## How it works

1. **Submit.** The submitter calls `submitModel(metadataURI, modelURI)`. The model record
   starts in state `SUBMITTED`.
2. **Evaluate (off-chain).** The frontend calls `POST /api/evaluate` on the backend. The
   backend runs `backend/ml_real_evaluator.py`, converts the metrics to basis points, assigns a
   tier from the thresholds in `profiles/TextCls-v1.profile.json`, hashes the report
   (keccak256 of stable-serialized JSON), and signs an `EvalAttestation` with the evaluator key.
   Each attestation carries the model's current nonce and a deadline one hour ahead.
3. **Post.** The submitter sends the bundle to `postEvaluation(...)`. The registry checks the
   deadline and nonce; `EvaluatorVerifier` recovers the EIP-712 signer and checks it against the
   evaluator allowlist. The registry stores the profile ID, profile spec hash, report hash,
   scores and tier, increments the nonce, and moves the model to `EVALUATED`.
4. **Certify.** `mintCertification(modelId)` mints a `CertificationNFT` to the submitter if the
   tier is not `NONE`, and moves the model to `CERTIFIED`.

## Components

| Path | Role |
|---|---|
| `contracts/EvaluatorVerifier.sol` | Owner-managed evaluator allowlist; EIP-712 digest and signer recovery (checks signature length, `v`, low-`s`, non-zero signer). |
| `contracts/ModelRegistry.sol` | Model records and lifecycle (`SUBMITTED -> EVALUATED -> CERTIFIED`); nonce-based replay protection and deadline checks. |
| `contracts/CertificationNFT.sol` | Minimal ERC-721-style certificate token written for this project (ownership, approvals, transfers, no token metadata). Only the registry can mint. |
| `contracts/VeriMLToken.sol` | Fixed-supply ERC-20 (OpenZeppelin) implementing the allocation from the Assignment 2 whitepaper. Deployed by `scripts/deploy.ts` but not used by the certification flow. |
| `backend/server.js` | HTTP server on `127.0.0.1:8080`: `/api/health`, `/api/config`, `/api/evaluate`, and the built frontend. |
| `backend/evaluator.js` | Runs the Python evaluator, computes the tier, builds the report hash, and signs the EIP-712 attestation. |
| `backend/ml_real_evaluator.py` | PyTorch evaluator (see below). |
| `frontend/` | React/Vite dApp: wallet connection, switch to the Hardhat network, submit, evaluate, post, mint, refresh status. |

### Evaluator

`backend/ml_real_evaluator.py` trains a small PyTorch classifier (hashed word and character
n-gram features, 1024 -> 64 -> 2 MLP, temperature-scaled) on an embedded synthetic sentiment
dataset, caches the checkpoint in `backend/artifacts/`, and reports:

- accuracy on the held-out synthetic test split,
- robustness: accuracy after deterministic typo injection,
- calibration: 1 - expected calibration error (10 bins),
- fairness: not evaluated (reported as 0).

The overall score is `0.45 * accuracy + 0.35 * robustness + 0.20 * calibration`. Tiers:
BRONZE >= 0.70, SILVER >= 0.80, GOLD >= 0.90 with every metric >= 0.85.

The evaluator does not download or run the model at `modelURI`. It records the URI in the
report and scores its own built-in classifier, so the scores do not depend on the submitted
model. It demonstrates the attestation pipeline, not model evaluation at scale.

## Results

From the [project report](docs/VeriML_Final_Project_Report.pdf) and the recorded evidence in
`docs/`:

**Tests.** `npm test` runs 9 tests, all passing (`docs/assignment3_test_output.txt`):

- contracts (5): submit -> post evaluation -> mint; rejects an expired attestation; rejects an
  unauthorized signer; rejects a replayed attestation (stale nonce); rejects minting when the
  tier is `NONE`;
- evaluator (2): deterministic profile identifiers; a full evaluation bundle from the PyTorch
  classifier;
- token (2): allocation of the fixed supply; rejection of zero-address allocation buckets.

The report (Section 9.3) counts the seven contract and evaluator tests; the two token tests
bring the suite to nine.

**Gas** (Hardhat network, solc 0.8.24, optimizer 200 runs, `viaIR`; report Table 4 and
`docs/assignment3_gas_metrics.json`):

| Operation | Gas used |
|---|---:|
| `submitModel` | 101,102 |
| `postEvaluation` | 198,973 |
| `mintCertification` | 111,593 |

`postEvaluation` can differ by a few gas between runs because its calldata (report hash and
signature) changes with each signed report. Regenerate with
`npx hardhat run scripts/assignment3_gas_report.js`.

**Evaluator output** (report Section 10.1): accuracy 1.0000, robustness 0.9937, calibration
0.8794, overall 0.9737, tier GOLD, on the embedded synthetic benchmark.

## Quick start

Requirements: Node.js (tested with Node 22), Python 3 with PyTorch importable as `python3`,
and MetaMask or another EIP-1193 browser wallet for the UI.

```bash
npm install
npm install --prefix frontend
python3 -m pip install torch   # evaluator dependency

npm run build                  # compile contracts
npm test                       # run the 9 tests
```

Run the full app locally in three terminals:

```bash
npm run node      # 1: Hardhat node on http://127.0.0.1:8545
npm run deploy    # 2: deploy contracts; writes backend/ and frontend/config.local.json
npm run app       # 3: build the frontend and serve UI + API on http://127.0.0.1:8080
```

Import one of the test accounts printed by `npm run node` into your wallet to send
transactions. The deploy script authorizes Hardhat account #1 as the evaluator, and the backend
derives that key from the standard Hardhat test mnemonic. These are public development keys:
never use them on a real network.

Other scripts: `npm run frontend:dev` (Vite dev server on port 5173, proxies `/api` to 8080),
`npm run deploy:hardhat` (deploy to the in-process Hardhat network), `npm run clean`.

## Repository layout

```text
contracts/    Solidity contracts
test/         Hardhat tests (contracts, evaluator, token) and EIP-712 helpers
backend/      Node.js API server, attestation builder, PyTorch evaluator
frontend/     React/Vite dApp
profiles/     Evaluation profile (metrics and tier thresholds)
scripts/      Deployment and gas-report scripts
docs/         Final report, whitepaper, technical note, wireframe, slides, test and gas evidence
```

## Scope

- **Trusted attestations, not zero-knowledge proofs.** The contracts check who signed an
  evaluation and that the attestation is unexpired and not replayed. They do not check how the
  scores were computed: trust rests on the allowlisted evaluator. There is no zero-knowledge or
  other proof of ML inference, on-chain or off-chain.
- The tier is computed off-chain and included in the signed attestation; the registry only
  checks that it is not `NONE` before minting.
- The evaluator scores a built-in classifier, not the submitted model (see above).
- Local development only: one owner-managed evaluator allowlist, the Hardhat test mnemonic, no
  public-network deployment. `VeriMLToken` is not connected to the certification flow.

## Course context

Built for UBC EECE 571G (Blockchain Software Engineering), 2026. The full write-up is in
[docs/VeriML_Final_Project_Report.pdf](docs/VeriML_Final_Project_Report.pdf).
