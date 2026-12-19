// Ortak kurum adına davet kodu üretir. Zincire yalnızca kodun hash'i gider.
//   node scripts/invite.mjs [usdc|xlm] [adet]
import { createHash, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { contract } from "./lib.mjs";

const [name = "usdc", count = "1"] = process.argv.slice(2);
const d = JSON.parse(readFileSync(`deployments/testnet-${name}.json`, "utf8"));
const call = contract(d.contract);
const letters = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // karışan harfler (I, L, O, U, 0, 1) yok

for (let i = 0; i < Number(count); i++) {
  const code = Array.from({ length: 20 }, () => letters[randomInt(letters.length)]).join("");
  const code_hash = createHash("sha256").update(code).digest("hex");
  await call("askida-partner", "add_invite", { partner: d.partner, code_hash });
  console.log(code.match(/.{5}/g).join("-"));
}
