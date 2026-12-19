// Barındırma panelindeki gizli değerleri denetler. Değerin kendisini asla kayda yazmaz.
import { Keypair } from "@stellar/stellar-sdk";

/** Yapıştırırken karışabilen boşluk, tırnak ve "AD=" kısmını temizler. */
function clean(name: string): string {
  const unquote = (s: string) => s.trim().replace(/^(["'])(.*)\1$/s, "$2").trim();
  const value = unquote(process.env[name] ?? "");
  return value.startsWith(`${name}=`) ? unquote(value.slice(name.length + 1)) : value;
}

function isKey(value: unknown): boolean {
  try {
    return typeof value === "string" && !!Keypair.fromSecret(value);
  } catch {
    return false;
  }
}

function problem(name: string, value: string): string | null {
  if (!value) return "boş";
  if (name === "SHOP_SECRETS") {
    try {
      const keys = Object.values(JSON.parse(value) as object);
      return keys.length > 0 && keys.every(isKey) ? null : "içindeki dükkân anahtarlarından biri geçersiz";
    } catch {
      return `{ ile başlayıp } ile biten bir JSON olmalı (şu an ${value.length} karakter)`;
    }
  }
  if (isKey(value)) return null;
  if (value.startsWith("G")) return "G ile başlıyor; bu hesabın adresi, S ile başlayan gizli anahtar gerekiyor";
  if (value.startsWith("{")) return "dükkân anahtarları (SHOP_SECRETS) bu kutuya yapıştırılmış";
  return `S ile başlayan 56 karakter olmalı (şu an ${value.length} karakter, S ile ${value.startsWith("S") ? "başlıyor" : "başlamıyor"})`;
}

/** Üç değeri temizler; geçersiz olan varsa hepsini birden yazar ve durur. */
export function checkSecrets() {
  const problems: string[] = [];
  for (const name of ["SPONSOR_SECRET", "BANK_SECRET", "SHOP_SECRETS"]) {
    process.env[name] = clean(name);
    const p = problem(name, process.env[name]!);
    if (p) problems.push(`AYAR HATASI: ${name}: ${p}`);
  }
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
}
