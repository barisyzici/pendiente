// Kullanıcının cüzdanı. ŞİMDİLİK: tarayıcıda duran bir testnet anahtarı.
// Passkey eklenince yalnızca bu dosya değişecek; ekranlar adres ve `invoke` dışında bir şey bilmez.
import { Keypair, authorizeEntry, xdr } from "@stellar/stellar-sdk";
import { PASSPHRASE, callFunction, simulate } from "../shared/askida.ts";
import { post } from "./api.ts";

const KEY = "askida.gecici-anahtar";

export function savedAddress(): string | null {
  const s = localStorage.getItem(KEY);
  return s && Keypair.fromSecret(s).publicKey();
}

export async function createWallet(): Promise<string> {
  const existing = savedAddress();
  if (existing) return existing;
  const kp = Keypair.random();
  const r = await fetch(`https://friendbot.stellar.org?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error("Testnet hesabı açılamadı. Biraz sonra tekrar dene.");
  localStorage.setItem(KEY, kp.secret());
  return kp.publicKey();
}

/** Çağrıyı kullanıcı adına imzalar; gönderme ve ücret sunucuda. */
export async function invoke(contract: string, fn: string, ...args: xdr.ScVal[]) {
  const signer = Keypair.fromSecret(localStorage.getItem(KEY)!);
  const { result, ledger } = await simulate(contract, fn, ...args);
  const auth = await Promise.all(
    (result.auth ?? []).map((entry) => authorizeEntry(entry, signer, ledger + 60, PASSPHRASE)));
  return post<{ hash: string; value: string | null }>("/api/submit", {
    func: callFunction(contract, fn, ...args).toXDR("base64"),
    auth: auth.map((a) => a.toXDR("base64")),
  });
}
