// Arayüz olmadan bir satış yapar ve kasanın sunucusuna ödetir (sunucu 8788'de açık olmalı).
// Anchor kapalıyken de ödemenin çalıştığını göstermek için kullanılır.
//   node scripts/sale.mjs [usdc|xlm]
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { account, contract } from "./lib.mjs";

const d = JSON.parse(readFileSync(`deployments/testnet-${process.argv[2] ?? "usdc"}.json`, "utf8"));
const call = contract(d.contract);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const shop = d.shops[1];
const buyer = `askida-musteri-${randomBytes(3).toString("hex")}`;
const code = randomBytes(16);
const secret = randomBytes(32);

const [beneficiary] = await Promise.all([
  account(buyer),
  call("askida-partner", "add_invite", { partner: d.partner, code_hash: sha(code) }),
]);
await call(buyer, "register", { beneficiary, code: code.toString("hex") });
const id = (await call(buyer, "reserve",
  { beneficiary, merchant: shop.address, amount: BigInt(process.env.AMOUNT ?? 10_000_000), secret_hash: sha(secret) })).replaceAll('"', "");
const r = await fetch(`${process.env.APP_URL ?? "http://localhost:8788"}/api/redeem`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ shop: shop.key, qr: `askida:${id}:${secret.toString("hex")}` }),
});
console.log(r.status, await r.text());
