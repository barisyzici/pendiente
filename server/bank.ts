// "Bankama aktar": dükkânın USDC'sini anchor üzerinden TL'ye çevirir (SEP-1, 10, 12, 6).
// Anchor kapalıysa yalnızca bu özellik bekler; kasada ödeme almak anchor'a bağlı değildir.
import { Asset, Keypair, Memo, Operation, StellarToml, WebAuth } from "@stellar/stellar-sdk";
import { PASSPHRASE, sendOperation, type Withdrawal } from "../shared/askida.ts";

class BankError extends Error {}
const CLOSED = "Banka aktarımı şu an kapalı. Paran kasanda duruyor, daha sonra tekrar deneyebilirsin.";

interface AnchorTx {
  id: string; status: string; amount_out: string | null; amount_fee: string | null;
  started_at: string; stellar_transaction_id: string | null;
}

export function createBankTransfer(domain: string, asset: Asset) {
  const tokens = new Map<string, { jwt: string; at: number }>();
  const busy = new Set<string>();

  async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    const body = await r.json();
    if (!r.ok) throw new Error(`anchor ${r.status}: ${JSON.stringify(body)}`);
    return body as T;
  }
  const jsonBody = (method: string, data: unknown): RequestInit =>
    ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });

  // SEP-1: adresleri anchor'ın stellar.toml dosyasından öğreniriz.
  async function discover() {
    const toml = await StellarToml.Resolver.resolve(domain, { allowHttp: domain.startsWith("localhost"), timeout: 5000 });
    const { WEB_AUTH_ENDPOINT, TRANSFER_SERVER, KYC_SERVER, SIGNING_KEY } = toml;
    if (!WEB_AUTH_ENDPOINT || !TRANSFER_SERVER || !KYC_SERVER || !SIGNING_KEY) throw new Error("anchor toml eksik");
    return { auth: WEB_AUTH_ENDPOINT, transfer: TRANSFER_SERVER, kyc: KYC_SERVER, signingKey: SIGNING_KEY };
  }

  // SEP-10: dükkân, anchor'ın verdiği metni anahtarıyla imzalayarak giriş yapar. SEP-12: kimlik adımı simülasyondur.
  async function login(shop: Keypair) {
    const anchor = await discover();
    const who = shop.publicKey();
    let token = tokens.get(who);
    if (!token || Date.now() - token.at > 10 * 60_000) {
      const { transaction } = await call<{ transaction: string }>(`${anchor.auth}?account=${who}`);
      const { tx } = WebAuth.readChallengeTx(transaction, anchor.signingKey, PASSPHRASE, domain, new URL(anchor.auth).host);
      tx.sign(shop);
      const { token: jwt } = await call<{ token: string }>(anchor.auth, jsonBody("POST", { transaction: tx.toXDR() }));
      token = { jwt, at: Date.now() };
      const kyc = jsonBody("PUT", {});
      await call(`${anchor.kyc}/customer`, { ...kyc, headers: { ...kyc.headers, authorization: `Bearer ${jwt}` } });
      tokens.set(who, token);
    }
    const headers = { authorization: `Bearer ${token.jwt}` };
    return <T>(path: string) => call<T>(`${anchor.transfer}${path}`, { headers });
  }

  /** Anchor'dan kaynaklanan hataları tek ve anlaşılır bir mesaja çevirir. */
  async function orClosed<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (e instanceof BankError) throw e;
      console.error("Anchor:", (e as Error).message);
      throw new BankError(CLOSED);
    }
  }

  return {
    /** SEP-6 withdraw: anchor bir hesap ve memo verir, dükkân USDC'yi oraya yollar. */
    async withdraw(shop: Keypair, balance: () => Promise<bigint>) {
      const who = shop.publicKey();
      if (busy.has(who)) throw new BankError("Aktarım zaten sürüyor.");
      busy.add(who);
      try {
        const units = await balance();
        if (units <= 0n) throw new BankError("Kasada aktarılacak para yok.");
        const amount = `${units / 10_000_000n}.${String(units % 10_000_000n).padStart(7, "0")}`;
        const order = await orClosed(async () => {
          const get = await login(shop);
          return get<{ id: string; account_id: string; memo_type: string; memo: string }>(
            `/withdraw?asset_code=${asset.code}&type=bank_account&amount=${amount}`);
        });
        if (order.memo_type !== "id") throw new BankError(CLOSED);
        const { hash } = await sendOperation(
          shop, Operation.payment({ destination: order.account_id, asset, amount }), Memo.id(order.memo));
        return { id: order.id, hash };
      } finally {
        busy.delete(who);
      }
    },

    /** Dükkânın son aktarımları; kaydı anchor tutar. */
    history: (shop: Keypair) => orClosed(async (): Promise<Withdrawal[]> => {
      const get = await login(shop);
      const { transactions } = await get<{ transactions: AnchorTx[] }>(
        `/transactions?asset_code=${asset.code}&kind=withdrawal&limit=10`);
      return transactions
        .filter((t) => t.stellar_transaction_id)
        .slice(0, 5)
        .map((t) => ({
          id: t.id,
          status: t.status === "completed" ? "done" : t.status === "error" ? "failed" : "moving",
          amount: t.amount_out ? Number(t.amount_out) : null,
          fee: t.amount_fee ? Number(t.amount_fee) : null,
          at: t.started_at,
          tx: t.stellar_transaction_id!,
        }));
    }),
  };
}
