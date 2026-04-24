import { expect } from "chai";
import { ethers } from "hardhat";
import { signAttestation } from "./helpers/eip712";
import { keccakJson } from "./helpers/hashing";

describe("VeriML (ModelRegistry + EIP712 + CertificationNFT)", function () {
  it("happy path: submit -> postEvaluation -> mintCertification", async () => {
    const [deployer, evaluator, user] = await ethers.getSigners();

    const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
    const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
    const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
      await verifier.getAddress(),
      await nft.getAddress()
    );

    // set registry as minter for NFT
    await nft.connect(deployer).setMinter(await registry.getAddress());

    // allowlist evaluator
    await verifier.connect(deployer).setAuthorizedEvaluator(await evaluator.getAddress(), true);

    // submit model
    await registry.connect(user).submitModel("http://meta", "http://model");
    const modelId = (await registry.nextModelId()) - 1n;

    // example report + evalHash
    const report = {
      version: "1.0",
      modelId: Number(modelId),
      benchmark: { name: "TextCls-v1" },
      metrics: { accuracy: 0.91, robustness: 0.84, calibration: 0.78, fairness: 0.0 },
      overall: 0.85,
      tier: "SILVER",
    };
    const evalHash = keccakJson(report);

    // profile
    const profileId = ethers.keccak256(ethers.toUtf8Bytes("TextCls-v1"));
    const profileSpecHash = ethers.keccak256(ethers.toUtf8Bytes("profileSpec example"));

    const msg = {
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: 9100,
      rob_bps: 8400,
      cal_bps: 7800,
      fair_bps: 0,
      overall_bps: 8500,
      tier: 2, // SILVER (0 NONE,1 BRONZE,2 SILVER,3 GOLD)
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    const sig = await signAttestation(evaluator, await registry.getAddress(), msg);

    // post evaluation
    await registry.connect(user).postEvaluation(
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      { acc_bps: 9100, rob_bps: 8400, cal_bps: 7800, fair_bps: 0, overall_bps: 8500 },
      2, // Tier.SILVER
      msg.nonce,
      msg.deadline,
      sig
    );

    const stored = await registry.models(modelId);
    expect(stored.evalHash).to.equal(evalHash);

    // mint certification
    await registry.connect(user).mintCertification(modelId);
    const stored2 = await registry.models(modelId);
    expect(stored2.certTokenId).to.not.equal(0n);
  });

  it("rejects expired attestation", async () => {
    const [deployer, evaluator, user] = await ethers.getSigners();
    const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
    const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
    const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
      await verifier.getAddress(),
      await nft.getAddress()
    );
    await nft.connect(deployer).setMinter(await registry.getAddress());
    await verifier.connect(deployer).setAuthorizedEvaluator(await evaluator.getAddress(), true);

    await registry.connect(user).submitModel("m", "u");
    const modelId = (await registry.nextModelId()) - 1n;

    const evalHash = ethers.keccak256(ethers.toUtf8Bytes("r"));
    const profileId = ethers.keccak256(ethers.toUtf8Bytes("TextCls-v1"));
    const profileSpecHash = ethers.keccak256(ethers.toUtf8Bytes("spec"));

    const msg = {
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: 7000,
      rob_bps: 7000,
      cal_bps: 7000,
      fair_bps: 0,
      overall_bps: 7000,
      tier: 1,
      nonce: 0n,
      deadline: 1n, // expired
    };

    const sig = await signAttestation(evaluator, await registry.getAddress(), msg);

    await expect(
      registry.connect(user).postEvaluation(
        modelId,
        profileId,
        profileSpecHash,
        evalHash,
        { acc_bps: 7000, rob_bps: 7000, cal_bps: 7000, fair_bps: 0, overall_bps: 7000 },
        1,
        msg.nonce,
        msg.deadline,
        sig
      )
    ).to.be.revertedWith("ATTESTATION_EXPIRED");
  });

  it("rejects unauthorized evaluator signer", async () => {
    const [deployer, evaluator, user] = await ethers.getSigners();
    const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
    const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
    const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
      await verifier.getAddress(),
      await nft.getAddress()
    );
    await nft.connect(deployer).setMinter(await registry.getAddress());

    // NOTE: we do NOT allowlist evaluator
    await registry.connect(user).submitModel("m", "u");
    const modelId = (await registry.nextModelId()) - 1n;

    const report = { a: 1, modelId: Number(modelId) };
    const evalHash = keccakJson(report);

    const profileId = ethers.keccak256(ethers.toUtf8Bytes("TextCls-v1"));
    const profileSpecHash = ethers.keccak256(ethers.toUtf8Bytes("spec"));

    const msg = {
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: 8000,
      rob_bps: 8000,
      cal_bps: 8000,
      fair_bps: 0,
      overall_bps: 8000,
      tier: 2,
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };

    const sig = await signAttestation(evaluator, await registry.getAddress(), msg);

    await expect(
      registry.connect(user).postEvaluation(
        modelId,
        profileId,
        profileSpecHash,
        evalHash,
        { acc_bps: 8000, rob_bps: 8000, cal_bps: 8000, fair_bps: 0, overall_bps: 8000 },
        2,
        msg.nonce,
        msg.deadline,
        sig
      )
    ).to.be.revertedWith("EVAL_NOT_AUTHORIZED");
  });

  it("rejects replay (nonce mismatch)", async () => {
    const [deployer, evaluator, user] = await ethers.getSigners();
    const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
    const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
    const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
      await verifier.getAddress(),
      await nft.getAddress()
    );
    await nft.connect(deployer).setMinter(await registry.getAddress());
    await verifier.connect(deployer).setAuthorizedEvaluator(await evaluator.getAddress(), true);

    await registry.connect(user).submitModel("m", "u");
    const modelId = (await registry.nextModelId()) - 1n;

    const evalHash = ethers.keccak256(ethers.toUtf8Bytes("r"));
    const profileId = ethers.keccak256(ethers.toUtf8Bytes("TextCls-v1"));
    const profileSpecHash = ethers.keccak256(ethers.toUtf8Bytes("spec"));

    const msg = {
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: 8000,
      rob_bps: 8000,
      cal_bps: 8000,
      fair_bps: 0,
      overall_bps: 8000,
      tier: 2,
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };
    const sig = await signAttestation(evaluator, await registry.getAddress(), msg);

    // First post OK
    await registry.connect(user).postEvaluation(
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      { acc_bps: 8000, rob_bps: 8000, cal_bps: 8000, fair_bps: 0, overall_bps: 8000 },
      2,
      msg.nonce,
      msg.deadline,
      sig
    );

    // Replay same nonce/signature should fail (nonce is now 1)
    await expect(
      registry.connect(user).postEvaluation(
        modelId,
        profileId,
        profileSpecHash,
        evalHash,
        { acc_bps: 8000, rob_bps: 8000, cal_bps: 8000, fair_bps: 0, overall_bps: 8000 },
        2,
        msg.nonce,
        msg.deadline,
        sig
      )
    ).to.be.revertedWith("BAD_NONCE");
  });

  it("rejects mint when tier is NONE", async () => {
    const [deployer, evaluator, user] = await ethers.getSigners();
    const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
    const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
    const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
      await verifier.getAddress(),
      await nft.getAddress()
    );
    await nft.connect(deployer).setMinter(await registry.getAddress());
    await verifier.connect(deployer).setAuthorizedEvaluator(await evaluator.getAddress(), true);

    await registry.connect(user).submitModel("m", "u");
    const modelId = (await registry.nextModelId()) - 1n;

    const evalHash = ethers.keccak256(ethers.toUtf8Bytes("r"));
    const profileId = ethers.keccak256(ethers.toUtf8Bytes("TextCls-v1"));
    const profileSpecHash = ethers.keccak256(ethers.toUtf8Bytes("spec"));

    const msg = {
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      acc_bps: 1000,
      rob_bps: 1000,
      cal_bps: 1000,
      fair_bps: 0,
      overall_bps: 1000,
      tier: 0, // NONE
      nonce: 0n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    };
    const sig = await signAttestation(evaluator, await registry.getAddress(), msg);

    await registry.connect(user).postEvaluation(
      modelId,
      profileId,
      profileSpecHash,
      evalHash,
      { acc_bps: 1000, rob_bps: 1000, cal_bps: 1000, fair_bps: 0, overall_bps: 1000 },
      0,
      msg.nonce,
      msg.deadline,
      sig
    );

    await expect(registry.connect(user).mintCertification(modelId)).to.be.revertedWith("NOT_CERTIFIABLE");
  });
});
