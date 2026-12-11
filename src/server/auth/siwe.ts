import "server-only";
import {
  createPublicClient,
  getAddress,
  http,
  isHex,
  verifyMessage,
  type Hex,
} from "viem";
import { base, baseSepolia, mainnet } from "viem/chains";
import { parseSiweMessage, validateSiweMessage } from "viem/siwe";

// Chains whose smart wallets we can check on-chain (Base first).
const SUPPORTED_CHAINS = { [base.id]: base, [baseSepolia.id]: baseSepolia, [mainnet.id]: mainnet };

export type SiweCheck =
  | { ok: true; address: `0x${string}`; nonce: string; chainId: number }
  | { ok: false; reason: string };

/**
 * Checks the text of a Sign-In With Ethereum message (no signature yet):
 * right website, not expired, has an address and a nonce.
 */
export function checkSiweMessage(
  message: string,
  expected: { domains: string[]; now?: Date },
): SiweCheck {
  if (typeof message !== "string" || message.length > 2000) {
    return { ok: false, reason: "bad message" };
  }
  const fields = parseSiweMessage(message);
  const { address, nonce, chainId, issuedAt } = fields;
  if (!address || !nonce || !chainId) {
    return { ok: false, reason: "message is missing fields" };
  }
  const now = expected.now ?? new Date();
  // The message must name our own website, so a signature collected by a
  // phishing site cannot be used to log in here.
  if (!fields.domain || !expected.domains.includes(fields.domain)) {
    return { ok: false, reason: "wrong website" };
  }
  try {
    if (!fields.uri || !expected.domains.includes(new URL(fields.uri).host)) {
      return { ok: false, reason: "wrong website" };
    }
  } catch {
    return { ok: false, reason: "wrong website" };
  }
  const valid = validateSiweMessage({
    message: fields,
    domain: fields.domain,
    time: now,
  });
  if (!valid) return { ok: false, reason: "message expired or invalid" };
  // Reject messages "issued" in the future or more than 10 minutes ago.
  if (issuedAt) {
    const age = now.getTime() - issuedAt.getTime();
    if (age < -60_000 || age > 10 * 60_000) {
      return { ok: false, reason: "message is too old" };
    }
  }
  if (!(chainId in SUPPORTED_CHAINS)) {
    return { ok: false, reason: "unsupported network" };
  }
  return { ok: true, address: getAddress(address), nonce, chainId };
}

/**
 * Checks that `address` really signed `message`.
 * Normal wallets are checked offline; smart wallets (like Base Account)
 * are checked on-chain via ERC-1271 / ERC-6492.
 */
export async function checkSignature(
  message: string,
  signature: string,
  address: `0x${string}`,
  chainId: number,
): Promise<boolean> {
  if (!isHex(signature) || signature.length > 20_000) return false;
  const sig = signature as Hex;

  try {
    if (await verifyMessage({ address, message, signature: sig })) return true;
  } catch {
    // Not a plain wallet signature, try the smart-wallet check below.
  }

  const chain = SUPPORTED_CHAINS[chainId as keyof typeof SUPPORTED_CHAINS];
  if (!chain) return false;
  try {
    const client = createPublicClient({ chain, transport: http() });
    return await client.verifyMessage({ address, message, signature: sig });
  } catch {
    return false;
  }
}
