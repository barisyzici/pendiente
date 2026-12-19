import { useCallback, useEffect, useRef, useState } from "react";

async function json<T>(r: Response): Promise<T> {
  const body = await r.json().catch(() => null);
  if (!r.ok || body === null) throw new Error(body?.error ?? "Sunucuya ulaşılamadı. Biraz sonra tekrar dene.");
  return body as T;
}
export const get = <T,>(url: string) => fetch(url).then((r) => json<T>(r));
export const post = <T,>(url: string, data: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
    .then((r) => json<T>(r));

/** Veriyi yükler ve verilen aralıkla yeniler. Geciken eski yanıtlar yok sayılır. */
export function useLive<T>(load: () => Promise<T>, deps: unknown[], everyMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const turn = useRef(0);
  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await load();
      if (mine === turn.current) { setData(next); setFailed(false); }
    } catch {
      if (mine === turn.current) setFailed(true);
    }
  }, deps);
  useEffect(() => {
    setData(null);
    void refresh();
    const t = setInterval(refresh, everyMs);
    return () => { clearInterval(t); turn.current++; };
  }, [refresh, everyMs]);
  return { data, failed, refresh };
}
