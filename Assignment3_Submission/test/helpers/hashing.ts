import { ethers } from "hardhat";

/**
 * IMPORTANT:
 * - This keccak hash must match Python's keccak256(reportBytes).
 * - We use a stable JSON stringify to avoid key-order differences.
 * - Production systems should use RFC 8785 (JCS). For this course, stableStringify is enough.
 */
export function keccakJson(jsonObj: any): string {
  const stable = stableStringify(jsonObj);
  return ethers.keccak256(ethers.toUtf8Bytes(stable));
}

function stableStringify(obj: any): string {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(",")}]`;
  const keys = Object.keys(obj).sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`);
  return `{${entries.join(",")}}`;
}
