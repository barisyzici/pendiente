// Askıdan al: davet koduyla kayıt, dükkân ve öğün seçimi, süreli QR.
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import {
  CITIES, HANDOVER, arg, averageMeal, checkInvite, friendlyError, isMember, money, normalizeCode, qrText, reads, toHex, toUnits,
  type City, type Config, type Dish, type Rates, type Shop,
} from "../../shared/askida.ts";
import { post, useLive } from "../api.ts";
import { t, tData } from "../i18n.ts";
import { CheckIcon, Rail } from "../art.tsx";
import { createWallet, findWallet, invoke, savedAddress } from "../wallet.ts";

interface Ticket { id: string; secret: string; shop: string; dish: Dish }
interface Props { config: Config; rates: Rates }

export function Take({ config, rates }: Props) {
  const ticketKey = `askida.kupon.${config.contract}`;
  const memberKey = `askida.kayit.${config.contract}`;
  const [member, setMember] = useState(() => !!savedAddress() && !!localStorage.getItem(memberKey));
  const [ticket, setTicket] = useState<Ticket | null>(() => JSON.parse(localStorage.getItem(ticketKey) ?? "null"));

  if (!member)
    return <Join config={config} onDone={() => { localStorage.setItem(memberKey, "1"); setMember(true); }} />;
  if (ticket)
    return <TicketView config={config} ticket={ticket}
      onClose={() => { localStorage.removeItem(ticketKey); setTicket(null); }} />;
  return <Shops config={config} rates={rates}
    onTicket={(t) => { localStorage.setItem(ticketKey, JSON.stringify(t)); setTicket(t); }} />;
}

function Join({ config, onDone }: { config: Config; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // Kod geçersizse boşuna passkey oluşturmayalım.
      const bytes = new TextEncoder().encode(normalizeCode(code));
      await checkInvite(config.contract, bytes);
      const me = await createWallet();
      await invoke(config.contract, "register", arg.address(me), arg.bytes(bytes));
      onDone();
    } catch (err) {
      // Önceki denemede kayıt zincire geçmiş ama yanıtı bize ulaşmamış olabilir.
      const me = savedAddress();
      if (me && await isMember(config.contract, me).catch(() => false)) return onDone();
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  async function demoCode() {
    setBusy(true);
    setError("");
    try {
      setCode((await post<{ code: string }>("/api/demo-code", {})).code);
    } catch (err) {
      setError(friendlyError(err));
    }
    setBusy(false);
  }

  async function comeBack() {
    setBusy(true);
    setError("");
    try {
      const me = await findWallet();
      if (await isMember(config.contract, me)) return onDone();
      setError("Cüzdanın duruyor ama henüz kayıtlı değil. Davet kodunu girip kayıt ol.");
    } catch (err) {
      console.error(err);
      setError("Askıda hesabın bulunamadı. Biraz sonra tekrar dene ya da davet koduyla kayıt ol.");
    }
    setBusy(false);
  }

  return (
    <section className="hero"><div className="wrap split">
      <div>
        <h1>{t("Biri senin için askıya bir öğün bıraktı.")}</h1>
        <p className="lead">{t("Davet kodunu bir kez gir. Sonra her gün, seçtiğin dükkândan seçtiğin öğünü al.")}</p>
        <Rail count={4} />
      </div>
      <div className="card">
      <form onSubmit={submit}>
        <label htmlFor="code">{t("Davet kodu")}</label>
        <input id="code" className="code" value={code} onChange={(e) => setCode(e.target.value)}
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        {error && <p className="error" role="alert">{tData(error)}</p>}
        <button className="primary" disabled={busy || !normalizeCode(code)}>{t(busy ? "Bekleniyor…" : "Kayıt ol")}</button>
      </form>
      <div className="demo">
        <p><strong>{t("Davet kodun yok mu?")}</strong> <button className="link" disabled={busy} onClick={demoCode}>{t("Bana deneme kodu ver")}</button></p>
        <p className="quiet">{t("Yalnızca demo için. Gerçekte kodu dernek veya kulüp verir.")}</p>
      </div>
      <p>{t("Şifre yok. Telefonun parmak izi, Face ID veya ekran kilidini birkaç kez sorar.")}</p>
      <p><button className="link" disabled={busy} onClick={comeBack}>{t("Daha önce kayıt oldum")}</button></p>
      <p className="quiet">{t("Adını ya da telefonunu sormuyoruz. Kodu sana derneğin veya kulübün verir.")}</p>
      </div>
    </div></section>
  );
}

function Shops({ config, rates, onTicket }: Props & { onTicket: (t: Ticket) => void }) {
  const [city, setCity] = useState<City>("istanbul");
  const [choice, setChoice] = useState<{ shop: Shop; dish: Dish } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const perUsd = rates.perUsd[CITIES[city].currency];
  const cityName = tData(CITIES[city].label);
  const shops = config.shops.filter((s) => s.city === city);

  const live = useLive(async () => {
    const r = reads(config.contract);
    const [inCity, general, cap, canEat] = await Promise.all([
      r.pool(city), r.pool(null), r.mealCap(city), r.canEat(savedAddress()!)]);
    return { pool: inCity + general, cap, canEat };
  }, [config.contract, city], 15_000);

  const meals = live.data && Number(live.data.pool / averageMeal(config, rates, city));

  async function take() {
    if (!choice) return;
    setBusy(true);
    setError("");
    try {
      const secret = crypto.getRandomValues(new Uint8Array(32));
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", secret));
      const { value } = await invoke(config.contract, "reserve",
        arg.address(savedAddress()!), arg.address(choice.shop.address),
        arg.amount(toUnits(choice.dish.price, perUsd)), arg.bytes(hash));
      onTicket({ id: value!, secret: toHex(secret), shop: choice.shop.key, dish: choice.dish });
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
      void live.refresh();
    }
  }

  return (
    <>
      <section className="hero"><div className="wrap">
      <div className="cities" role="group" aria-label={t("Şehir")}>
        {(Object.keys(CITIES) as City[]).map((c) => (
          <button key={c} aria-pressed={c === city} disabled={busy}
            onClick={() => { setCity(c); setChoice(null); setError(""); }}>{tData(CITIES[c].label)}</button>
        ))}
      </div>
      <h1>
        {live.data === null
          ? t(live.failed ? "Askıya şu an bakılamıyor." : "Askıya bakılıyor…")
          : meals ? t("{city} askısında yaklaşık {n} öğün var.", { city: cityName, n: meals })
          : live.data.pool > 0n ? t("{city} askısında az para kaldı.", { city: cityName })
          : t("{city} askısı şu an boş.", { city: cityName })}
      </h1>
      {live.data && !live.data.canEat && (
        <p className="notice">{t("Bugünkü öğününü aldın. Yarın yine bekleriz.")}</p>
      )}
      </div></section>
      <div className="wrap body two lift">
      {shops.map((shop) => (
        <section className="card shop" key={shop.key} aria-labelledby={shop.key}>
          <h2 id={shop.key}>{shop.name}</h2>
          {shop.menu.map((dish) => {
            const cost = toUnits(dish.price, perUsd);
            const ok = !!live.data?.canEat && cost <= live.data.pool && cost <= live.data.cap;
            const chosen = choice?.shop.key === shop.key && choice.dish.name === dish.name;
            return (
              <button key={dish.name} className="dish" aria-pressed={chosen} disabled={!ok || busy}
                onClick={() => setChoice({ shop, dish })}>
                <span>{tData(dish.name)}</span>{chosen && <CheckIcon />}<span className="price">{money(dish.price, city)}</span>
              </button>
            );
          })}
        </section>
      ))}
      </div>
      {error && <div className="wrap"><p className="error" role="alert">{tData(error)}</p></div>}
      {choice && (
        <div className="bar"><div className="wrap">
          <p><strong>{tData(choice.dish.name)}</strong><br />{choice.shop.name}</p>
          <button className="primary" onClick={take} disabled={busy}>{t(busy ? "Ayrılıyor…" : "Askıdan al")}</button>
        </div></div>
      )}
    </>
  );
}

function TicketView({ config, ticket, onClose }: { config: Config; ticket: Ticket; onClose: () => void }) {
  const shop = config.shops.find((s) => s.key === ticket.shop)!;
  const [qr, setQr] = useState("");
  const [now, setNow] = useState(Date.now());
  const { data: voucher, failed } = useLive(
    () => reads(config.contract).voucher(BigInt(ticket.id)), [config.contract, ticket.id], 4000);

  useEffect(() => {
    void QRCode.toString(qrText(ticket.id, ticket.secret), { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then(setQr);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticket]);

  if (voucher?.status === "Redeemed")
    return (
      <section className="hero"><div className="wrap center">
        <h1>{t("Afiyet olsun!")}</h1>
        <p className="lead">{t("{shop} parasını aldı. Yarın yeni bir öğün seçebilirsin.", { shop: shop.name })}</p>
        <button className="primary" onClick={onClose}>{t("Dükkânlara dön")}</button>
      </div></section>
    );

  const left = voucher && Math.max(0, Number(voucher.expires_at) - Math.floor(now / 1000));
  if (voucher && (voucher.status === "Released" || left === 0))
    return (
      <section className="hero"><div className="wrap center">
        <h1>{t("Bu kodun süresi doldu.")}</h1>
        <p className="lead">{t("Öğünün parası askıya dönüyor, hakkın duruyor. Yeniden seçebilirsin.")}</p>
        <button className="primary" onClick={onClose}>{t("Yeniden seç")}</button>
      </div></section>
    );

  return (
    <section className="hero"><div className="wrap center">
      <h1>{t("Bu kodu kasada göster.")}</h1>
      <div className="card ticket">
        <h2>{shop.name}</h2>
        <div className="qr" role="img" aria-label={t("Kasada okutulacak QR kodu")} dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="stub">
        <p className="dish-line"><span>{tData(ticket.dish.name)}</span><span className="price">{money(ticket.dish.price, shop.city)}</span></p>
        <p className="timer">
          {left !== null
            ? t("{time} içinde kullan", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })
            : t(failed ? "Süre şu an okunamıyor, kod yine de geçerli." : "Süre okunuyor…")}
        </p>
        </div>
      </div>
      <p className="solo">
        {t("Tek cihazla mı deniyorsun?")}<br />
        <a className="button ghost" href="#/kasa" onClick={() => {
          sessionStorage.setItem(HANDOVER, qrText(ticket.id, ticket.secret));
          localStorage.setItem("askida.kasa", shop.key);
        }}>{t("Kasaya bu kodla geç (demo)")}</a>
      </p>
      <details>
        <summary>{t("Kamera okumuyor mu?")}</summary>
        <p>{t("Bu metni kasadaki kutuya yapıştır:")}</p>
        <code>{qrText(ticket.id, ticket.secret)}</code>
      </details>
    </div></section>
  );
}
