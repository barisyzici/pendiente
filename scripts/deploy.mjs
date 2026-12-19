// Kontratı testnet'e yükler, iki şehri ve dört örnek dükkânı tanımlar.
//   node scripts/deploy.mjs <wasm>        -> gerçek testnet USDC ile
//   node scripts/deploy.mjs <wasm> xlm    -> deneme kopyası, test XLM'i ile
import { writeFileSync } from "node:fs";
import { UNIT, USDC, account, contract, stellar } from "./lib.mjs";

const [wasm, token = "usdc"] = process.argv.slice(2);
if (!wasm) throw new Error("Kullanım: node scripts/deploy.mjs <wasm> [usdc|xlm]");
const asset = token === "xlm" ? "native" : USDC;

const shops = [
  { key: "askida-firin", name: "Moda Fırını", city: "istanbul" },
  { key: "askida-lokanta", name: "Kadıköy Lokantası", city: "istanbul" },
  { key: "askida-cafe", name: "Café Ñuñoa", city: "santiago" },
  { key: "askida-picada", name: "La Picada", city: "santiago" },
];

const [admin, partner, donor] = await Promise.all([
  account("askida-admin"), account("askida-partner"),
  account("askida-donor"), account("askida-student"),
]);
// G... hesabı, USDC alabilmek için önce ona güven hattı (trustline) açmalı.
const trust = (key) => asset === "native" ? null :
  stellar("tx", "new", "change-trust", "--source", key, "--line", asset, "--network", "testnet");
await Promise.all([
  trust("askida-donor"),
  ...shops.map(async (s) => {
    s.address = await account(s.key);
    await trust(s.key);
  }),
]);

const sac = await stellar("contract", "id", "asset", "--asset", asset, "--network", "testnet");
const id = await stellar(
  "contract", "deploy", "--wasm", wasm, "--source", "askida-admin", "--network", "testnet",
  "--", "--admin", admin, "--usdc", sac,
);
const call = contract(id);
await call("askida-admin", "set_city", { city: "istanbul", meal_cap: 5n * UNIT });
await call("askida-admin", "set_city", { city: "santiago", meal_cap: 8n * UNIT });
await call("askida-admin", "add_partner", { partner });
for (const s of shops)
  await call("askida-partner", "approve_merchant",
    { partner, merchant: s.address, city: s.city, daily_cap: 100n * UNIT });

const file = `deployments/testnet-${token}.json`;
writeFileSync(file, JSON.stringify(
  { network: "testnet", contract: id, token: sac, asset, admin, partner, shops }, null, 2) + "\n");
console.log(`${file}\nhttps://stellar.expert/explorer/testnet/contract/${id}`);
if (asset !== "native") console.log(`Test USDC gönderilecek bağışçı hesabı: ${donor}`);
