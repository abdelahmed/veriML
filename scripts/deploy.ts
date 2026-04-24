import fs from "node:fs/promises";
import path from "node:path";
import { ethers, network } from "hardhat";

const DEV_MNEMONIC = "test test test test test test test test test test test junk";
const EVALUATOR_INDEX = 1;

async function writeJson(relativePath: string, data: unknown) {
  const absolutePath = path.join(process.cwd(), relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, JSON.stringify(data, null, 2));
}

async function main() {
  const [deployer, evaluator, community, treasury, team, evaluatorRewards, researchGrants, strategicPartners, liquidity] = await ethers.getSigners();

  const verifier = await (await ethers.getContractFactory("EvaluatorVerifier")).deploy();
  const nft = await (await ethers.getContractFactory("CertificationNFT")).deploy();
  const token = await (await ethers.getContractFactory("VeriMLToken")).deploy(
    community.address,
    treasury.address,
    team.address,
    evaluatorRewards.address,
    researchGrants.address,
    strategicPartners.address,
    liquidity.address
  );
  const registry = await (await ethers.getContractFactory("ModelRegistry")).deploy(
    await verifier.getAddress(),
    await nft.getAddress()
  );

  // Make registry the NFT minter
  await nft.setMinter(await registry.getAddress());
  await verifier.setAuthorizedEvaluator(await evaluator.getAddress(), true);

  const chainId = Number((await ethers.provider.getNetwork()).chainId);

  const frontendConfig = {
    appName: "VeriML Course MVP",
    network: network.name,
    chainId,
    rpcUrl: "http://127.0.0.1:8545",
    registryAddress: await registry.getAddress(),
    verifierAddress: await verifier.getAddress(),
    nftAddress: await nft.getAddress(),
    tokenAddress: await token.getAddress(),
    profileName: "TextCls-v1",
  };

  const backendConfig = {
    ...frontendConfig,
    evaluatorAddress: await evaluator.getAddress(),
    evaluatorIndex: EVALUATOR_INDEX,
    devMnemonic: DEV_MNEMONIC,
    profilePath: path.join(process.cwd(), "profiles", "TextCls-v1.profile.json"),
    artifactsDir: path.join(process.cwd(), "backend", "artifacts"),
  };

  await writeJson("frontend/config.local.json", frontendConfig);
  await writeJson("backend/config.local.json", backendConfig);

  console.log("Deployer:", deployer.address);
  console.log("Authorized evaluator:", await evaluator.getAddress());
  console.log("Verifier:", await verifier.getAddress());
  console.log("NFT:", await nft.getAddress());
  console.log("Token:", await token.getAddress());
  console.log("Registry:", await registry.getAddress());
  console.log("\nConfig written to:");
  console.log("  frontend/config.local.json");
  console.log("  backend/config.local.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
