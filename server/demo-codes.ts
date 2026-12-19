// Demo davet kodları. Gerçek kullanımda kodu ortak kurum verir; bunlar herkes deneyebilsin diye testnet'te açıktır.
import { checkInvite, normalizeCode } from "../shared/askida.ts";

export function createDemoCodes(contract: string, codes: string[]) {
  const left = [...codes];
  return async () => {
    // Verilen kod sıranın sonuna geçer, böylece aynı anda gelen iki kişi aynı kodu almaz.
    for (let tries = left.length; tries > 0 && left.length; tries--) {
      const code = left.shift()!;
      left.push(code);
      try {
        await checkInvite(contract, new TextEncoder().encode(normalizeCode(code)));
        return code;
      } catch (e) {
        if (!(e as Error).message.includes("Error(Contract, #5)")) throw e;
        left.splice(left.indexOf(code), 1); // Kullanılmış
      }
    }
    throw new Error("Deneme kodları bitti. Davet kodun varsa onu kullanabilirsin.");
  };
}
