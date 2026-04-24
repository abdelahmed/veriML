const hre = require("hardhat");
const { ethers } = hre;
const path = require("path");
const { buildEvaluationBundle } = require("../backend/evaluator.js");

async function main() {
  const [, evaluator, user] = await ethers.getSigners();

  const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
  const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
  const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
    await verifier.getAddress(),
    await nft.getAddress()
  );

  await nft.setMinter(await registry.getAddress());
  await verifier.setAuthorizedEvaluator(await evaluator.getAddress(), true);

  const submitTx = await registry
    .connect(user)
    .submitModel("ipfs://demo-model-metadata.json", "ipfs://demo-model.onnx");
  const submitReceipt = await submitTx.wait();

  const modelId = Number((await registry.nextModelId()) - 1n);

  const bundle = await buildEvaluationBundle({
    modelId,
    metadataURI: "ipfs://demo-model-metadata.json",
    modelURI: "ipfs://demo-model.onnx",
    nonce: 0,
    verifyingContract: await registry.getAddress(),
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    evaluatorWallet: evaluator,
    profilePath: path.join(process.cwd(), "profiles", "TextCls-v1.profile.json"),
    artifactsDir: path.join(process.cwd(), "backend", "artifacts"),
  });

  const s = bundle.scores;
  const postTx = await registry.connect(user).postEvaluation(
    modelId,
    bundle.profileId,
    bundle.profileSpecHash,
    bundle.evalHash,
    [s.acc_bps, s.rob_bps, s.cal_bps, s.fair_bps, s.overall_bps],
    bundle.tier,
    BigInt(bundle.nonce),
    BigInt(bundle.deadline),
    bundle.signature
  );
  const postReceipt = await postTx.wait();

  const mintTx = await registry.connect(user).mintCertification(modelId);
  const mintReceipt = await mintTx.wait();

  console.log(
    JSON.stringify(
      {
        submitModelGas: Number(submitReceipt.gasUsed),
        postEvaluationGas: Number(postReceipt.gasUsed),
        mintCertificationGas: Number(mintReceipt.gasUsed),
        tier: bundle.tierLabel,
        overall_bps: bundle.scores.overall_bps,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});