// Betiklerin ortak kısmı: Stellar CLI'yi çağırır.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
export const USDC = "USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const UNIT = 10_000_000n; // 1 USDC, 7 ondalık

export async function stellar(...args) {
  try {
    const { stdout } = await run("stellar", args, { maxBuffer: 1 << 24 });
    return stdout.trim();
  } catch (e) {
    throw new Error(`stellar ${args.slice(0, 3).join(" ")}: ${e.stderr || e.message}`);
  }
}

/** Testnet hesabı yoksa oluşturur; adresini döner. Anahtarlar depoda değil, CLI'nin kendi klasöründe durur. */
export async function account(name) {
  const known = (await stellar("keys", "ls")).split(/\r?\n/).map((s) => s.trim());
  if (!known.includes(name)) await stellar("keys", "generate", name, "--network", "testnet", "--fund");
  return stellar("keys", "address", name);
}

export function contract(id) {
  return (source, fn, args = {}) =>
    stellar(
      "contract", "invoke", "--id", id, "--source", source, "--network", "testnet", "--", fn,
      ...Object.entries(args).flatMap(([k, v]) => [`--${k}`, String(v)]),
    );
}
