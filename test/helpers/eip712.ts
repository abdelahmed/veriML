import { ethers } from "hardhat";

export const DOMAIN = (chainId: bigint, verifyingContract: string) => ({
  name: "VeriML",
  version: "1",
  chainId: Number(chainId),
  verifyingContract,
});

export const TYPES = {
  EvalAttestation: [
    { name: "modelId", type: "uint256" },
    { name: "profileId", type: "bytes32" },
    { name: "profileSpecHash", type: "bytes32" },
    { name: "evalHash", type: "bytes32" },
    { name: "acc_bps", type: "uint16" },
    { name: "rob_bps", type: "uint16" },
    { name: "cal_bps", type: "uint16" },
    { name: "fair_bps", type: "uint16" },
    { name: "overall_bps", type: "uint16" },
    { name: "tier", type: "uint8" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

export type AttestationMsg = {
  modelId: bigint;
  profileId: string;
  profileSpecHash: string;
  evalHash: string;
  acc_bps: number;
  rob_bps: number;
  cal_bps: number;
  fair_bps: number;
  overall_bps: number;
  tier: number;
  nonce: bigint;
  deadline: bigint;
};

export async function signAttestation(
  signer: any,
  verifyingContract: string,
  msg: AttestationMsg
) {
  const net = await ethers.provider.getNetwork();
  const domain = DOMAIN(net.chainId, verifyingContract);
  return await signer.signTypedData(domain, TYPES, msg);
}
