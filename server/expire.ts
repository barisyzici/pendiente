// Süresi dolan kuponların parasını havuza döndürür. Kontrat bunu herkese açık tutar ama kendiliğinden yapmaz.
import { Keypair } from "@stellar/stellar-sdk";
import { arg, callFunction, reads, send } from "../shared/askida.ts";

const EVERY = 60_000;
const MARGIN = 10_000; // Zincirin saati bizimkinden biraz geride olabilir.

export function startExpiryWatch(contract: string, payer: Keypair) {
  const open = new Map<bigint, number>(); // kupon no → bitiş zamanı (ms)
  let next = 1n;

  async function check() {
    // Yeni kuponları sırayla oku. Olmayan numaraya gelince dur.
    for (;;) {
      const v = await reads(contract).voucher(next).catch((e: Error) => {
        if (/Error\(Contract, #15\)/.test(e.message)) return null;
        throw e;
      });
      if (!v) break;
      if (v.status === "Open") open.set(next, Number(v.expires_at) * 1000);
      next++;
    }
    for (const [id, until] of open) {
      if (Date.now() < until + MARGIN) continue;
      const v = await reads(contract).voucher(id);
      if (v.status === "Open") {
        const { hash } = await send(payer, callFunction(contract, "release_expired", arg.id(id)));
        console.log(`Kupon ${id} süresi doldu, para havuza döndü: ${hash}`);
      }
      open.delete(id);
    }
  }

  async function loop() {
    try {
      await check();
    } catch (e) {
      console.error("Kupon iadesi:", (e as Error).message);
    }
    setTimeout(loop, EVERY);
  }
  void loop();
}
