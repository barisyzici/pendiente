// Testnet'te uçtan uca deneme: kayıt -> bağış -> ayırma -> kasada ödeme, ardından reddedilmesi gerekenler.
//   node scripts/smoke.mjs deployments/testnet-xlm.json
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { UNIT, account, contract } from "./lib.mjs";

const d = JSON.parse(readFileSync(process.argv[2], "utf8"));
const call = contract(d.contract);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const num = async (...a) => BigInt((await call(...a)).replaceAll('"', ""));
const rejected = async (code, p) =>
  assert.match((await p.then(() => ({ message: "kabul edildi!" }), (e) => e)).message, new RegExp(`#${code}\\b`));

const [donor, student] = await Promise.all([account("askida-donor"), account("askida-student")]);
const shop = d.shops[0];
const city = JSON.stringify(shop.city); // isteğe bağlı (Option) parametre JSON ister
const step = (s) => console.log("OK", s);

if ((await call("askida-student", "can_eat", { beneficiary: student })) !== "true") {
  const code = randomBytes(16);
  await call("askida-partner", "add_invite", { partner: d.partner, code_hash: sha(code) });
  await call("askida-student", "register", { beneficiary: student, code: code.toString("hex") });
}
step("davet koduyla kayıt");

const before = await num("askida-donor", "pool", { city });
await call("askida-donor", "donate", { donor, amount: 5n * UNIT, city });
assert.equal(await num("askida-donor", "pool", { city }), before + 5n * UNIT);
step("bağış havuza girdi");

const secret = randomBytes(32);
const amount = 3n * UNIT;
const id = await num("askida-student", "reserve",
  { beneficiary: student, merchant: shop.address, amount, secret_hash: sha(secret) });
step(`öğün ayrıldı, kupon ${id}`);

const pay = (s) => call(shop.key, "redeem", { merchant: shop.address, voucher_id: id, secret: s.toString("hex") });
await rejected(20, pay(randomBytes(32)));
step("yanlış QR şifresi reddedildi");
const paid = await num(shop.key, "merchant_paid_today", { merchant: shop.address });
await pay(secret);
assert.equal(await num(shop.key, "merchant_paid_today", { merchant: shop.address }), paid + amount);
step("esnafa ödendi");

await rejected(17, pay(secret));
step("aynı kupon ikinci kez reddedildi");
await rejected(12, call("askida-student", "reserve",
  { beneficiary: student, merchant: shop.address, amount, secret_hash: sha(secret) }));
step("aynı gün ikinci öğün reddedildi");
