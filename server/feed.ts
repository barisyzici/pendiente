// Canlı akış: kontratın zincirdeki olaylarını okur. Olaylarda yalnızca şehir, tutar ve zaman var.
import { rpc, scValToNative } from "@stellar/stellar-sdk";
import { RPC_URL, type City, type FeedItem } from "../shared/askida.ts";

const server = new rpc.Server(RPC_URL);
const WEEK_LEDGERS = 7 * 17_280;
const KINDS: Record<string, FeedItem["kind"]> = { donated: "donated", meal_eaten: "eaten" };

export function createFeed(contract: string) {
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [contract] }];
  let items: FeedItem[] = [];
  let cursor = "";
  let readAt = 0;
  let reading: Promise<void> | null = null;

  async function readNew() {
    // İlk okumada son bir hafta (RPC daha azını saklıyorsa o kadarı), sonra yalnızca yeniler.
    // RPC uzun aralığı sayfa sayfa tarar.
    let startLedger = 0;
    if (!cursor) {
      const { latestLedger, oldestLedger } = await server.getHealth();
      startLedger = Math.max(oldestLedger + 100, latestLedger - WEEK_LEDGERS);
    }
    for (let page = 0; page < 30; page++) {
      const r = cursor
        ? await server.getEvents({ cursor, filters, limit: 100 })
        : await server.getEvents({ startLedger, filters, limit: 100 });
      for (const e of r.events) {
        const [name, city] = e.topic.map((t) => scValToNative(t)) as [string, City | null];
        const kind = KINDS[name];
        if (!kind) continue;
        const { amount } = scValToNative(e.value) as { amount: bigint };
        items.unshift({ id: e.id, kind, city, amount: amount.toString(), at: e.ledgerClosedAt, tx: e.txHash });
      }
      items = items.slice(0, 50);
      const done = r.cursor === cursor;
      cursor = r.cursor;
      if (done) break;
    }
    readAt = Date.now();
  }

  return async () => {
    if (Date.now() - readAt > 4000) {
      reading ??= readNew().finally(() => { reading = null; });
      await reading;
    }
    return items;
  };
}
