// Askıya bırak: şehir ve öğün sayısı seç, kendi paranla tutarı gör, passkey ile bırak. Altta canlı akış.
import { useState } from "react";
import {
  CITIES, arg, averageMeal, friendlyError, money, reads, toLocal,
  type City, type Config, type FeedItem, type Rates,
} from "../../shared/askida.ts";
import { get, post, useLive } from "../api.ts";
import { CheckIcon, GiveIcon, Rail, TakeIcon, TillIcon } from "../art.tsx";
import { createWallet, invoke, savedAddress } from "../wallet.ts";

interface Props { config: Config; rates: Rates }
interface Gift { meals: number; city: City | null; at: string; hash: string }
const MAX_MEALS = 5;
const PLACES: (City | null)[] = ["istanbul", "santiago", null];
const placeName = (c: City | null) => (c ? CITIES[c].label : "En çok nerede gerekiyorsa");

export function Give({ config, rates }: Props) {
  const giftKey = `askida.birakilan.${config.contract}`;
  const [gift, setGift] = useState<Gift | null>(() => JSON.parse(localStorage.getItem(giftKey) ?? "null"));
  const [city, setCity] = useState<City | null>("istanbul");
  const [from, setFrom] = useState<City>("santiago"); // bağışçının ülkesi: hangi parayla ödediği
  const [meals, setMeals] = useState(1);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const feed = useLive(() => get<FeedItem[]>("/api/feed"), [], 6000);
  // Şehir seçilmeden bırakılanlar iki şehirde de kullanılabilir.
  const pools = useLive(async () => {
    const r = reads(config.contract);
    const [istanbul, santiago, general] = await Promise.all([r.pool("istanbul"), r.pool("santiago"), r.pool(null)]);
    return { istanbul: istanbul + general, santiago: santiago + general };
  }, [config.contract], 15_000);

  const inMoney = (units: bigint, place: City) =>
    money(toLocal(units, rates.perUsd[CITIES[place].currency]), place);
  const amount = averageMeal(config, rates, city) * BigInt(meals);

  async function give() {
    setError("");
    try {
      if (!savedAddress()) setStep("Passkey oluşturuluyor…");
      const me = await createWallet();
      setStep("Ödeme alınıyor (simülasyon)…");
      await post("/api/simulate-payment", { address: me, amount: amount.toString() });
      setStep("Askıya bırakılıyor…");
      const { hash } = await invoke(config.contract, "donate", arg.address(me), arg.amount(amount), arg.city(city));
      const g = { meals, city, at: new Date().toISOString(), hash };
      localStorage.setItem(giftKey, JSON.stringify(g));
      setGift(g);
      setMeals(1);
      scrollTo(0, 0);
      void feed.refresh();
      void pools.refresh();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setStep("");
    }
  }

  // Havuz ortak: hangi lokmanın kimin bağışından çıktığı bilinmez, sonrasında yenen öğünler sayılır.
  const since = gift && (feed.data ?? []).filter(
    (i) => i.kind === "eaten" && (!gift.city || i.city === gift.city) && Date.parse(i.at) > Date.parse(gift.at)).length;

  return (
    <>
      <section className="hero">
        <div className="wrap split">
          <div>
            <h1>Bir öğün bırak, dünyanın öbür ucunda biri yesin.</h1>
            <p className="lead">Santiago'dan bıraktığın öğünü İstanbul'da biri, mahallesindeki dükkândan kendi seçerek alır. Ya da tam tersi.</p>
            <Rail count={meals} />
          </div>

          <div className="card">
            <div aria-live="polite">
              {gift && (
                <div className="paid">
                  <p className="big"><CheckIcon />{gift.meals} öğün bıraktın</p>
                  <p>
                    {since
                      ? `O zamandan beri ${gift.city ? `${placeName(gift.city)} askısından` : "askıdan"} ${since} öğün alındı.`
                      : "Biri askıdan bir öğün aldığında burada göreceksin."}
                  </p>
                  <a href={`https://stellar.expert/explorer/testnet/tx/${gift.hash}`} target="_blank" rel="noreferrer">İşlemi zincirde gör</a>
                </div>
              )}
            </div>

            <fieldset disabled={!!step}>
              <legend>Nereye</legend>
              <div className="options">
                {PLACES.map((p) => (
                  <button key={placeName(p)} aria-pressed={p === city} onClick={() => setCity(p)}>{placeName(p)}</button>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={!!step}>
              <legend>Kaç öğün</legend>
              <div className="stepper">
                <button aria-label="Bir öğün azalt" disabled={meals === 1} onClick={() => setMeals(meals - 1)}>−</button>
                <output aria-live="polite">{meals}</output>
                <button aria-label="Bir öğün artır" disabled={meals === MAX_MEALS} onClick={() => setMeals(meals + 1)}>+</button>
              </div>
            </fieldset>

            <fieldset disabled={!!step}>
              <legend>Hangi parayla</legend>
              <div className="options">
                <button aria-pressed={from === "santiago"} onClick={() => setFrom("santiago")}>Şili pesosu</button>
                <button aria-pressed={from === "istanbul"} onClick={() => setFrom("istanbul")}>Türk lirası</button>
              </div>
            </fieldset>

            <p className="sum"><span>Toplam</span><span className="big">{inMoney(amount, from)}</span></p>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={!!step} onClick={give}>{step || "Askıya bırak"}</button>
            <p className="quiet">
              Banka ödemesi simülasyondur, senden para alınmaz. Karşılığı olan test parası ise zincirde gerçekten havuza gider.
              {!savedAddress() && " İlk seferde telefonun parmak izi, Face ID veya ekran kilidini birkaç kez sorar."}
            </p>
          </div>
        </div>
      </section>

      <div className="wrap body wide-right">
        <section className="card pools" aria-labelledby="askida">
          <h2 id="askida">Askıda şu an</h2>
          {(Object.keys(CITIES) as City[]).map((c) => {
            const left = pools.data?.[c];
            return (
              <div className="pool" key={c}>
                <p>
                  <strong>{CITIES[c].label}</strong><br />
                  <span className="quiet">{left !== undefined ? inMoney(left, c) : pools.failed ? "Şu an okunamıyor" : "…"}</span>
                </p>
                {left !== undefined && <p className="big">{Number(left / averageMeal(config, rates, c))} öğün</p>}
              </div>
            );
          })}
        </section>

        <section className="card" aria-labelledby="akis">
          <h2 id="akis">Son hareketler</h2>
          {feed.data?.length ? (
            <ul className="feed">
              {feed.data.slice(0, 6).map((i) => (
                <li key={i.id} className={i.kind}>
                  {i.kind === "eaten" ? <TakeIcon /> : <GiveIcon />}
                  <a href={`https://stellar.expert/explorer/testnet/tx/${i.tx}`} target="_blank" rel="noreferrer">{describe(i, inMoney)}</a>
                  <time dateTime={i.at}>{ago(i.at)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p>{feed.data ? "Henüz bir hareket yok. İlk öğünü sen bırakabilirsin." : feed.failed ? "Akış şu an okunamıyor." : "Yükleniyor…"}</p>
          )}
        </section>
      </div>

      <section className="how">
        <div className="wrap">
          <h2>Nasıl çalışıyor?</h2>
          <ol className="steps">
            <li><GiveIcon /><h3>Sen bırakırsın</h3><p>Kendi paranla ödersin. Bağış, harcanana kadar kontratta dolar karşılığı bekler.</p></li>
            <li><TakeIcon /><h3>Biri seçer</h3><p>Davet koduyla kayıtlı biri dükkânı ve yemeği kendi seçer, kasada QR kodunu gösterir.</p></li>
            <li><TillIcon /><h3>Esnaf parasını alır</h3><p>Para o anda dükkâna geçer. Yemeği alanın adı hiçbir yere yazılmaz.</p></li>
          </ol>
        </div>
      </section>
    </>
  );
}

function describe(i: FeedItem, inMoney: (units: bigint, place: City) => string) {
  const value = inMoney(BigInt(i.amount), i.city ?? "istanbul");
  if (i.kind === "eaten") return `${placeName(i.city)}: biri ${value} değerinde bir öğün aldı`;
  return i.city ? `${placeName(i.city)} askısına ${value} bırakıldı` : `Ortak askıya ${value} bırakıldı`;
}

const relative = new Intl.RelativeTimeFormat("tr", { numeric: "auto", style: "short" });
function ago(at: string) {
  const minutes = Math.round((Date.parse(at) - Date.now()) / 60_000);
  if (minutes > -1) return "az önce";
  return minutes > -60 ? relative.format(minutes, "minute") : relative.format(Math.round(minutes / 60), "hour");
}
