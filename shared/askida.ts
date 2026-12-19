// Kontratla konuşan ortak kod: hem tarayıcı hem sunucu kullanır.
import {
  Account, Contract, Keypair, Memo, Networks, Operation, TransactionBuilder,
  nativeToScVal, rpc, scValToNative, xdr,
} from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
/** Passkey Kit'in testnet'teki akıllı cüzdan kodu (passkey-kit, deployments-2026-09-01). */
export const WALLET_WASM_HASH = "97ce047884106b1c6c3bb40b8973cc48db1c4dad95c9e20462bf2c701daa764e";

export type City = "istanbul" | "santiago";
export type Currency = "TRY" | "CLP";
export const CITIES: Record<City, { label: string; currency: Currency; locale: string }> = {
  istanbul: { label: "İstanbul", currency: "TRY", locale: "tr-TR" },
  santiago: { label: "Santiago", currency: "CLP", locale: "es-CL" },
};

export interface Dish { name: string; price: number } // yerel para birimiyle
export interface Shop { key: string; name: string; city: City; address: string; menu: Dish[] }
export interface Rates {
  perUsd: Record<Currency, number>;
  source: "reflector" | "sabit";
  updatedAt: number | null;
}
export interface Config { contract: string; token: "usdc" | "xlm"; tokenAddress: string; shops: Shop[] }
/** Dükkânın anchor üzerinden banka aktarımı; tutarlar TL. */
export interface Withdrawal {
  id: string; status: "moving" | "done" | "failed"; amount: number | null; fee: number | null; at: string; tx: string;
}

/** Zincirdeki bir olay. city = null: "en çok nerede gerekiyorsa". */
export interface FeedItem {
  id: string; kind: "donated" | "eaten"; city: City | null; amount: string; at: string; tx: string;
}

export type VoucherStatus = "Open" | "Redeemed" | "Released";
export interface Voucher { amount: bigint; expires_at: bigint; merchant: string; status: VoucherStatus }

const server = new rpc.Server(RPC_URL);
const sym = (s: string) => nativeToScVal(s, { type: "symbol" });
export const arg = {
  address: (a: string) => nativeToScVal(a, { type: "address" }),
  amount: (n: bigint) => nativeToScVal(n, { type: "i128" }),
  id: (n: bigint) => nativeToScVal(n, { type: "u64" }),
  bytes: (b: Uint8Array) => nativeToScVal(b, { type: "bytes" }),
  city: (c: City | null) => (c ? sym(c) : xdr.ScVal.scvVoid()),
};

/** İşlemi göndermeden çalıştırır. Okumalar ve imzalanacak izinler için yeter. */
export async function simulate(contract: string, fn: string, ...args: xdr.ScVal[]) {
  const nobody = new Account(Keypair.random().publicKey(), "0");
  const tx = new TransactionBuilder(nobody, { fee: "100", networkPassphrase: PASSPHRASE })
    .addOperation(new Contract(contract).call(fn, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  return { result: sim.result!, ledger: sim.latestLedger };
}

export async function read<T>(contract: string, fn: string, ...args: xdr.ScVal[]): Promise<T> {
  return scValToNative((await simulate(contract, fn, ...args)).result.retval) as T;
}

export const reads = (contract: string) => ({
  pool: (city: City | null) => read<bigint>(contract, "pool", arg.city(city)),
  mealCap: (city: City) => read<bigint>(contract, "city_meal_cap", sym(city)),
  canEat: (who: string) => read<boolean>(contract, "can_eat", arg.address(who)),
  paidToday: (shop: string) => read<bigint>(contract, "merchant_paid_today", arg.address(shop)),
  async voucher(id: bigint): Promise<Voucher> {
    const v = await read<Omit<Voucher, "status"> & { status: [VoucherStatus] }>(contract, "voucher", arg.id(id));
    return { ...v, status: v.status[0] };
  },
});

// Kaynak hesap başına tek sıra: aynı hesabın iki işlemi çakışmasın.
const queues = new Map<string, Promise<unknown>>();

/** Kod kullanılabilir mi? İşlem göndermeden bakar; geçersizse kontratın hatasını verir. */
export const checkInvite = (contract: string, code: Uint8Array) =>
  simulate(contract, "register", arg.address(Keypair.random().publicKey()), arg.bytes(code));

/** Kontrat üyeliğe koddan önce bakar: boş kodla denenince üye için 6 numaralı hatayı verir. */
export const isMember = (contract: string, who: string) =>
  simulate(contract, "register", arg.address(who), arg.bytes(new Uint8Array()))
    .then(() => false, (e: Error) => {
      if (e.message.includes("Error(Contract, #6)")) return true;
      if (e.message.includes("Error(Contract, #5)")) return false;
      throw e;
    });

/** Kontrat çağrısını `payer` hesabıyla gönderir. */
export const send = (payer: Keypair, func: xdr.HostFunction, auth?: xdr.SorobanAuthorizationEntry[]) =>
  sendOperation(payer, Operation.invokeHostFunction({ func, auth }));

/** İşlemi gönderir ve sonucu bekler. Yalnızca sunucuda kullanılır. */
export function sendOperation(payer: Keypair, op: xdr.Operation, memo: Memo = Memo.none()) {
  const key = payer.publicKey();
  const job = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const tx = new TransactionBuilder(await server.getAccount(key), { fee: "10000", networkPassphrase: PASSPHRASE, memo })
      .addOperation(op)
      .setTimeout(30)
      .build();
    const isCall = op.body().switch().name === "invokeHostFunction";
    const ready = isCall ? await server.prepareTransaction(tx) : tx;
    ready.sign(payer);
    const sent = await server.sendTransaction(ready);
    if (sent.status === "ERROR") throw new Error("İşlem ağ tarafından kabul edilmedi.");
    const done = await server.pollTransaction(sent.hash, { attempts: 30 });
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS)
      throw new Error(`İşlem tamamlanamadı: ${sent.hash}`);
    const value = done.returnValue ? scValToNative(done.returnValue) : null;
    return { hash: sent.hash, value: typeof value === "bigint" ? value.toString() : value };
  });
  queues.set(key, job);
  return job;
}

export function callFunction(contract: string, fn: string, ...args: xdr.ScVal[]): xdr.HostFunction {
  return new Contract(contract).call(fn, ...args).body().invokeHostFunctionOp().hostFunction();
}

// ---------- QR ve davet kodu ----------

/** "Bu kodla kasaya geç" düğmesi: QR metnini aynı cihazdaki kasaya taşır. */
export const HANDOVER = "askida.deneme";

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export const qrText = (id: string, secret: string) => `askida:${id}:${secret}`;
export function parseQr(text: string): { id: bigint; secret: Uint8Array } | null {
  const m = /^askida:(\d{1,19}):([0-9a-f]{64})$/.exec(text.trim());
  return m && { id: BigInt(m[1]), secret: Uint8Array.from(m[2].match(/../g)!, (h) => parseInt(h, 16)) };
}

// ---------- Para ----------

export const toUnits = (local: number, perUsd: number) => BigInt(Math.round((local / perUsd) * 1e7));
export const toLocal = (units: bigint, perUsd: number) => (Number(units) / 1e7) * perUsd;

/** Bir öğünün ortalama bedeli: şehrin menülerinin ortalaması; şehir yoksa iki şehrin ortalaması. */
export function averageMeal(config: Config, rates: Rates, city: City | null): bigint {
  const usd = config.shops
    .filter((s) => !city || s.city === city)
    .flatMap((s) => s.menu.map((d) => d.price / rates.perUsd[CITIES[s.city].currency]));
  return BigInt(Math.round((usd.reduce((a, b) => a + b, 0) / usd.length) * 1e7));
}

export function money(amount: number, city: City) {
  const { currency, locale } = CITIES[city];
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(amount));
  return currency === "TRY" ? `${n} TL` : `$${n} CLP`;
}

// ---------- Hata mesajları ----------

const MESSAGES: Record<number, string> = {
  5: "Bu davet kodu geçersiz ya da daha önce kullanılmış.",
  6: "Bu cihaz zaten kayıtlı.",
  7: "Önce davet koduyla kayıt olmalısın.",
  9: "Bu dükkân şu anda askıya kapalı.",
  11: "Bu öğün şehrin üst sınırını aşıyor.",
  12: "Bugünkü öğününü aldın. Yarın yine bekleriz.",
  13: "Bu dükkânın bugünkü askısı doldu. Başka bir dükkân seçebilirsin.",
  14: "Askıda bu öğüne yetecek para kalmadı. Daha uygun bir öğün seçebilirsin.",
  15: "Böyle bir kupon yok.",
  16: "Bu kupon başka bir dükkân için alınmış.",
  17: "Bu kupon daha önce kullanılmış ya da iptal olmuş.",
  18: "Bu kuponun süresi dolmuş.",
  20: "QR kodu doğrulanamadı.",
};

export function friendlyError(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  if (/Error\((Auth|Crypto),/.test(text)) return "İmza doğrulanamadı. Tekrar dene.";
  const code = /Error\(Contract, #(\d+)\)/.exec(text)?.[1];
  if (code) return MESSAGES[Number(code)] ?? `İşlem reddedildi (kod ${code}).`;
  if (/HostError|fetch|network|ECONN|timeout/i.test(text)) return "Stellar ağına ulaşılamadı. Biraz sonra tekrar dene.";
  return text;
}
