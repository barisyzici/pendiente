// Sunucunun .env dosyasını Stellar CLI'deki testnet hesaplarından üretir. Anahtarları ekrana yazmaz.
//   node scripts/env.mjs [usdc|xlm]
import { readFileSync, writeFileSync } from "node:fs";
import { account, stellar } from "./lib.mjs";

const name = process.argv[2] ?? "usdc";
const { shops } = JSON.parse(readFileSync(`deployments/testnet-${name}.json`, "utf8"));
await account("askida-sponsor");
const secret = (key) => stellar("keys", "secret", key);
const shopSecrets = Object.fromEntries(
  await Promise.all(shops.map(async (s) => [s.key, await secret(s.key)])));
writeFileSync(".env",
  `DEPLOYMENT=${name}\nAPI_PORT=8788\nSPONSOR_SECRET=${await secret("askida-sponsor")}\n` +
  `BANK_SECRET=${await secret("askida-donor")}\n` +
  `SHOP_SECRETS=${JSON.stringify(shopSecrets)}\n`);
console.log(`.env yazıldı (${name})`);
