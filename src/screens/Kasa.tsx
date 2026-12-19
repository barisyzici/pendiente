// Esnaf kasası: QR okut, tutarı yerel parayla gör, günlük toplamı izle.
import QrScanner from "qr-scanner";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CITIES, friendlyError, money, reads, toLocal, type Config, type Rates } from "../../shared/askida.ts";
import { post, useLive } from "../api.ts";

const SHOP = "askida.kasa";

export function Kasa({ config, rates }: { config: Config; rates: Rates }) {
  const [key, setKey] = useState(() => localStorage.getItem(SHOP) ?? config.shops[0].key);
  const shop = config.shops.find((s) => s.key === key) ?? config.shops[0];
  const [scanning, setScanning] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState<{ amount: bigint; hash: string } | null>(null);
  const perUsd = rates.perUsd[CITIES[shop.city].currency];
  const local = (units: bigint) => money(toLocal(units, perUsd), shop.city);

  const today = useLive(() => reads(config.contract).paidToday(shop.address), [config.contract, shop.address], 15_000);

  async function redeem(qr: string) {
    setScanning(false);
    setBusy(true);
    setError("");
    setPaid(null);
    try {
      const r = await post<{ hash: string; value: string }>("/api/redeem", { shop: shop.key, qr });
      setPaid({ amount: BigInt(r.value), hash: r.hash });
      setText("");
      void today.refresh();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function pick(next: string) {
    localStorage.setItem(SHOP, next);
    setKey(next);
    setPaid(null);
    setError("");
    setScanning(false);
  }

  return (
    <>
      <label htmlFor="shop">Dükkân (demo)</label>
      <select id="shop" value={shop.key} disabled={busy} onChange={(e) => pick(e.target.value)}>
        {config.shops.map((s) => <option key={s.key} value={s.key}>{s.name}, {CITIES[s.city].label}</option>)}
      </select>

      <div aria-live="polite">
        {paid && (
          <div className="paid">
            <p className="big">{local(paid.amount)} alındı</p>
            <a href={`https://stellar.expert/explorer/testnet/tx/${paid.hash}`} target="_blank" rel="noreferrer">İşlemi zincirde gör</a>
          </div>
        )}
        {busy && <p>Ödeme alınıyor…</p>}
        {error && <p className="error">{error}</p>}
      </div>

      {scanning
        ? <Camera onText={redeem} onFail={(m) => { setScanning(false); setError(m); }} onCancel={() => setScanning(false)} />
        : <button className="primary" disabled={busy} onClick={() => { setPaid(null); setError(""); setScanning(true); }}>QR okut</button>}

      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void redeem(text); }}>
        <label htmlFor="qr">Kamera yoksa kodu yapıştır</label>
        <div className="row">
          <input id="qr" value={text} onChange={(e) => setText(e.target.value)} placeholder="askida:…" autoComplete="off" spellCheck={false} />
          <button disabled={busy || !text.trim()}>Ödemeyi al</button>
        </div>
      </form>

      <section className="slip">
        <h2>Bugünkü toplam</h2>
        <p className="big">{today.data !== null ? local(today.data) : today.failed ? "Şu an okunamıyor" : "…"}</p>
      </section>
    </>
  );
}

function Camera({ onText, onFail, onCancel }: { onText: (t: string) => void; onFail: (m: string) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let done = false;
    const scanner = new QrScanner(video.current!, (r) => {
      if (done) return;
      done = true;
      onText(r.data);
    }, { highlightScanRegion: true, returnDetailedScanResult: true });
    scanner.start().catch(() => { if (!done) onFail("Kamera açılamadı. İzin ver ya da kodu aşağıya yapıştır."); });
    return () => { done = true; scanner.destroy(); };
  }, []);
  return (
    <div className="camera">
      <video ref={video} muted playsInline />
      <button onClick={onCancel}>Vazgeç</button>
    </div>
  );
}
