# zkAI Verify / VeriML Course MVP Wireframe

## Main Demo Screen

```text
+----------------------------------------------------------------------------------+
| VeriML / zkAI Verify Course MVP                                                 |
| Submit model -> Evaluate off-chain -> Post signed attestation -> Mint NFT       |
+----------------------------------------------------------------------------------+
| Wallet & Network                                                                |
| [Connect Wallet] [Switch to Localhost]                                          |
| Account: 0x...                                                                  |
| Registry: 0x...                                                                 |
+----------------------------------------------------------------------------------+
| Submit Model                                                                    |
| Metadata URI: [ ipfs://demo-model-metadata.json                          ]      |
| Model URI:    [ ipfs://demo-model.onnx                                   ]      |
| [Submit Model On-Chain]                                                          |
+----------------------------------------------------------------------------------+
| Evaluate Model                                                                  |
| Model ID: [ 1 ]    Demo Target Tier: [Silver v]    [Generate Evaluation]        |
|                                                                                  |
| Evaluation Summary                 | Evaluation Report JSON                      |
| +--------------------------------+ | +----------------------------------------+ |
| | tier: SILVER                   | | | version: 1.0                          | |
| | overall_bps: 8600              | | | metrics: ...                          | |
| | evalHash: 0x...                | | | tier: SILVER                          | |
| +--------------------------------+ | +----------------------------------------+ |
+----------------------------------------------------------------------------------+
| Post Evaluation & Mint                                                          |
| [Post Evaluation On-Chain] [Mint Certification NFT] [Refresh Model Status]      |
|                                                                                  |
| Transaction Log                     | On-Chain Model Summary                    |
| +--------------------------------+ | +----------------------------------------+ |
| | submit tx: 0x...               | | | status: CERTIFIED                     | |
| | evaluate tx: 0x...             | | | tier: SILVER                          | |
| | mint tx: 0x...                 | | | certTokenId: 1                        | |
| +--------------------------------+ | +----------------------------------------+ |
+----------------------------------------------------------------------------------+
```

## Demo Flow

1. Connect MetaMask to the local Hardhat network.
2. Submit a model URI + metadata URI.
3. Choose a target demo tier and generate an evaluation bundle.
4. Post the EIP-712 signed evaluation to the contract.
5. Mint the certification NFT.
6. Show the final on-chain certified model state.