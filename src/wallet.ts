// Kullanıcının cüzdanı: Stellar'da küçük bir akıllı kontrat. Onu yalnızca bu cihazdaki passkey
// (parmak izi, Face ID veya ekran kilidi) açar. Gizli kelime yok; anahtar cihazdan çıkmaz.
import { TransactionBuilder, xdr, type Operation } from "@stellar/stellar-sdk";
import { PASSPHRASE, RPC_URL, WALLET_WASM_HASH, callFunction, simulate } from "../shared/askida.ts";
import { post } from "./api.ts";

const KEY = "askida.cuzdan";
interface Saved { address: string; keyId: string }
const saved = (): Saved | null => JSON.parse(localStorage.getItem(KEY) ?? "null");
const save = (w: Saved) => localStorage.setItem(KEY, JSON.stringify(w));

export const savedAddress = () => saved()?.address ?? null;

// Passkey Kit büyük olduğu için yalnızca gerekince yüklenir.
async function loadKit() {
  const [lib, { IndexedDBStorage }] = await Promise.all([import("passkey-kit"), import("passkey-kit/storage")]);
  const kit = new lib.PasskeyKit({
    rpcUrl: RPC_URL,
    networkPassphrase: PASSPHRASE,
    walletWasmHash: WALLET_WASM_HASH,
    storage: new IndexedDBStorage(),
  });
  return { lib, kit };
}
let loading: ReturnType<typeof loadKit> | undefined;
const passkeyKit = () => (loading ??= loadKit().catch((e) => { loading = undefined; throw e; }));

/** Passkey penceresi kapatılırsa anlaşılır bir mesaj verir. */
async function withPasskey<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof Error && e.name === "WebAuthnError")
      throw new Error("Parmak izi, Face ID veya ekran kilidi onaylanmadı. Tekrar deneyebilirsin.");
    throw e;
  }
}

const submit = (func: xdr.HostFunction, auth: xdr.SorobanAuthorizationEntry[]) =>
  post<{ hash: string; value: string | null }>("/api/submit", {
    func: func.toXDR("base64"),
    auth: auth.map((a) => a.toXDR("base64")),
  });

/** Passkey oluşturur ve cüzdanı testnet'te açar. Cihaz iki kez onay ister: oluşturma ve sahiplik kanıtı. */
export async function createWallet(): Promise<string> {
  const existing = savedAddress();
  if (existing) return existing;
  const { kit } = await passkeyKit();
  const created = await withPasskey(() => kit.createWallet("Askıda", "Askıda", {
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  }));
  const tx = TransactionBuilder.fromXDR(created.signedTx, PASSPHRASE);
  const op = tx.operations[0] as Operation.InvokeHostFunction;
  const { hash } = await submit(op.func, op.auth ?? []);
  save({ address: created.contractId, keyId: created.keyIdBase64 });
  await kit.confirmWalletCreation(created, hash);
  return created.contractId;
}

/** Daha önce açılmış cüzdanı, cihazdaki passkey ile yeniden bulur. */
export async function findWallet(): Promise<string> {
  const { lib, kit } = await passkeyKit();
  const indexer = lib.MercuryIndexer.forNetwork({ rpc: kit.rpc }, PASSPHRASE)!;
  const found = await withPasskey(() => kit.connectWallet({
    getWalletCandidates: (keyId) => indexer.findWallets(lib.SignerKey.Secp256r1(keyId)),
  }));
  save({ address: found.contractId, keyId: found.keyIdBase64 });
  return found.contractId;
}

/** Çağrıyı passkey ile imzalar; gönderme ve ücret sunucuda. */
export async function invoke(contract: string, fn: string, ...args: xdr.ScVal[]) {
  const me = saved();
  if (!me) throw new Error("Önce kayıt olmalısın.");
  const [{ lib, kit }, { result, ledger }] = await Promise.all([passkeyKit(), simulate(contract, fn, ...args)]);
  // connectWallet her açılışta fazladan onay isterdi; adresi zaten biliyoruz. İmzayı zincirdeki cüzdan denetler.
  kit.wallet = new lib.PasskeyClient({ contractId: me.address, rpcUrl: RPC_URL, networkPassphrase: PASSPHRASE });
  kit.keyId = me.keyId;
  const auth: xdr.SorobanAuthorizationEntry[] = [];
  for (const entry of result.auth ?? [])
    auth.push(await withPasskey(() => kit.signAuthEntry(entry, new lib.PasskeySigner(), { expiration: ledger + 60 })));
  return submit(callFunction(contract, fn, ...args), auth);
}
