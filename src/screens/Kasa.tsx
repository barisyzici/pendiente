// Esnaf kasası: QR okut, tutarı yerel parayla gör, günlük toplamı izle.
import QrScanner from "qr-scanner";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CITIES, HANDOVER, friendlyError, money, read, reads, arg, toLocal, type Config, type Rates, type Shop, type Withdrawal } from "../../shared/askida.ts";
import { get, post, useLive } from "../api.ts";
import { CheckIcon, ScanIcon } from "../art.tsx";
import { currentLang, t, tData, type Text } from "../i18n.ts";

const SHOP = "askida.kasa";

export function Kasa({ config, rates }: { config: Config; rates: Rates }) {
  const [key, setKey] = useState(() => localStorage.getItem(SHOP) ?? config.shops[0].key);
  const shop = config.shops.find((s) => s.key === key) ?? config.shops[0];
  const [scanning, setScanning] = useState(false);
  const [handed, setHanded] = useState(() => sessionStorage.getItem(HANDOVER) ?? "");
  const [text, setText] = useState(handed);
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
      sessionStorage.removeItem(HANDOVER);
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
    setHanded("");
    setText("");
    sessionStorage.removeItem(HANDOVER);
  }

  return (
    <>
      <section className="hero"><div className="wrap till">
      <div className="pick">
      <label htmlFor="shop">{t("Dükkân (demo)")}</label>
      <select id="shop" value={shop.key} disabled={busy} onChange={(e) => pick(e.target.value)}>
        {config.shops.map((s) => <option key={s.key} value={s.key}>{s.name}, {tData(CITIES[s.city].label)}</option>)}
      </select>
      </div>
      <div className="today">
        <p>{t("Bugünkü toplam")}</p>
        <p className="big">{today.data !== null ? local(today.data) : today.failed ? t("Şu an okunamıyor") : "…"}</p>
      </div>
      </div></section>

      <div className="wrap body two lift">
      <section className="card pay">
      <h2>{t("Ödeme al")}</h2>

      <div aria-live="polite">
        {paid && (
          <div className="paid">
            <p className="big"><CheckIcon />{t("{amount} alındı", { amount: local(paid.amount) })}</p>
            <a href={`https://stellar.expert/explorer/testnet/tx/${paid.hash}`} target="_blank" rel="noreferrer">{t("İşlemi zincirde gör")}</a>
            {handed && <p><a href="#/al">{t("Müşterinin ekranına dön")}</a></p>}
          </div>
        )}
        {busy && <p>{t("Ödeme alınıyor…")}</p>}
        {error && <p className="error">{tData(error)}</p>}
      </div>

      {handed && text === handed && !busy && (
        <div className="demo">
          <p>{t("Müşterinin kodu hazır. Esnaf gibi ödemeyi al.")}</p>
          <button className="primary" onClick={() => redeem(handed)}>{t("Ödemeyi al")}</button>
        </div>
      )}
      {scanning
        ? <Camera onText={redeem} onFail={(m) => { setScanning(false); setError(m); }} onCancel={() => setScanning(false)} />
        : <button className="primary" disabled={busy} onClick={() => { setPaid(null); setError(""); setScanning(true); }}><ScanIcon />{t("QR okut")}</button>}

      <form className="or" onSubmit={(e: FormEvent) => { e.preventDefault(); void redeem(text); }}>
        <label htmlFor="qr">{t("Kamera yoksa kodu yapıştır")}</label>
        <div className="row">
          <input id="qr" value={text} onChange={(e) => setText(e.target.value)} placeholder="askida:…" autoComplete="off" spellCheck={false} />
          <button disabled={busy || !text.trim()}>{t("Ödemeyi al")}</button>
        </div>
      </form>

      </section>

      <Bank key={shop.key} config={config} shop={shop} local={local} lastSale={paid?.hash} />
      </div>
    </>
  );
}

const WITHDRAWAL_STATUS: Record<Withdrawal["status"], Text> =
  { moving: "{amount} yolda", done: "{amount} hesaba geçti", failed: "{amount} tamamlanamadı" };

function Bank({ config, shop, local, lastSale }: { config: Config; shop: Shop; local: (u: bigint) => string; lastSale?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasBank = shop.city === "istanbul" && config.token === "usdc";
  const till = useLive(() => read<bigint>(config.tokenAddress, "balance", arg.address(shop.address)), [shop.address, lastSale], 15_000);
  const moves = useLive(
    () => (hasBank ? get<Withdrawal[]>(`/api/withdrawals/${shop.key}`) : Promise.resolve([])), [shop.key, hasBank], 5000);

  async function withdraw() {
    setBusy(true);
    setError("");
    try {
      await post("/api/withdraw", { shop: shop.key });
    } catch (e) {
      setError(friendlyError(e));
    }
    setBusy(false);
    void till.refresh();
    void moves.refresh();
  }

  return (
    <section className="card">
      <h2>{t("Kasadaki para")}</h2>
      <p className="big">{till.data !== null ? local(till.data) : till.failed ? t("Şu an okunamıyor") : "…"}</p>
      {hasBank ? (
        <>
          <button className="primary bank" disabled={busy || !till.data} onClick={withdraw}>{t(busy ? "Aktarılıyor…" : "Bankama aktar")}</button>
          {error && <p className="error" role="alert">{tData(error)}</p>}
          {!error && moves.failed && <p className="quiet">{t("Banka aktarımı şu an kapalı. Ödeme almaya devam edebilirsin.")}</p>}
          {!!moves.data?.length && (
            <ul className="feed">
              {moves.data.map((m) => (
                <li key={m.id}>
                  <a href={`https://stellar.expert/explorer/testnet/tx/${m.tx}`} target="_blank" rel="noreferrer">
                    {t(WITHDRAWAL_STATUS[m.status], { amount: m.amount === null ? t("Aktarım") : money(m.amount, shop.city) })}
                  </a>
                  {m.fee !== null && <span className="quiet">{t("kesinti {fee} TL", { fee: m.fee.toLocaleString(currentLang(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) })}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="quiet">{t("Çevirme işlemi test ortamındaki TR Mock Anchor ile yapılır. Banka hesabı ve havale simülasyondur.")}</p>
        </>
      ) : (
        <p className="quiet">{t("Peso olarak bankaya aktarma henüz yok, yol haritasında.")}</p>
      )}
    </section>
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
      <button onClick={onCancel}>{t("Vazgeç")}</button>
    </div>
  );
}
