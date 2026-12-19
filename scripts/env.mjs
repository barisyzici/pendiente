// Sunucunun .env dosyasını Stellar CLI'deki testnet hesaplarından üretir. Anahtarları ekrana yazmaz.
//   node scripts/env.mjs [usdc|xlm]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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
  `ANCHOR_DOMAIN=localhost:8787\n` +
  `SHOP_SECRETS=${JSON.stringify(shopSecrets)}\n`);
console.log(`.env yazıldı (${name})`);

// Yerelde çalışan TR Mock Anchor (README: "Bankama aktar"). Hazinesi demo bağış hesabıdır;
// böylece esnafın bozdurduğu USDC demo bakiyesine geri döner.
if (existsSync(".anchor")) {
  writeFileSync(".anchor/.env",
    `PORT=8787\nPUBLIC_URL=http://localhost:8787\nSTELLAR_MODE=live\nMIN_ONRAMP_TRY=0\nMIN_OFFRAMP_USDC=0\n` +
    `TREASURY_SECRET=${await secret("askida-donor")}\n`);
  console.log(".anchor/.env yazıldı");
}
