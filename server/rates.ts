// Kur: Reflector'ın mainnet'teki döviz kontratından salt okunur. Testnet'te TRY ve CLP yok.
import { Account, Contract, Keypair, Networks, TransactionBuilder, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Currency, Rates } from "../shared/askida.ts";

const REFLECTOR_FX = "CBKGPWGKSKZF52CFHMTRR23TBWTPMRDIYZ4O2P5VS65BMHYH4DXMCJZC";
const mainnet = new rpc.Server("https://mainnet.sorobanrpc.com", { timeout: 8000 });
const FALLBACK: Rates = { perUsd: { TRY: 51.4, CLP: 1013 }, source: "sabit", updatedAt: null };
const MAX_AGE_SECONDS = 24 * 3600;

async function lastPrice(currency: Currency) {
  const asset = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), xdr.ScVal.scvSymbol(currency)]);
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), {
    fee: "100", networkPassphrase: Networks.PUBLIC,
  }).addOperation(new Contract(REFLECTOR_FX).call("lastprice", asset)).setTimeout(30).build();
  const sim = await mainnet.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  const p = scValToNative(sim.result!.retval) as { price: bigint; timestamp: bigint } | null;
  if (!p || p.price <= 0n || Date.now() / 1000 - Number(p.timestamp) > MAX_AGE_SECONDS)
    throw new Error(`Reflector'da güncel ${currency} fiyatı yok`);
  return { perUsd: 1e14 / Number(p.price), timestamp: Number(p.timestamp) }; // 14 ondalık
}

let cache: { at: number; rates: Rates } | null = null;

export async function getRates(): Promise<Rates> {
  if (cache && Date.now() - cache.at < 60_000) return cache.rates;
  let rates: Rates;
  try {
    const [tl, clp] = await Promise.all([lastPrice("TRY"), lastPrice("CLP")]);
    rates = {
      perUsd: { TRY: tl.perUsd, CLP: clp.perUsd },
      source: "reflector",
      updatedAt: Math.min(tl.timestamp, clp.timestamp),
    };
  } catch (e) {
    console.warn("Reflector okunamadı, sabit kur kullanılıyor:", (e as Error).message);
    rates = FALLBACK;
  }
  cache = { at: Date.now(), rates };
  return rates;
}
