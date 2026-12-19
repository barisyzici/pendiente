// Askıya bırak: şehir ve öğün sayısı seç, kendi paranla tutarı gör, passkey ile bırak.
import { useState } from "react";
import {
  CITIES, arg, averageMeal, friendlyError, money, toLocal,
  type City, type Config, type Rates,
} from "../../shared/askida.ts";
import { Activity, useFeed } from "../Activity.tsx";
import { post } from "../api.ts";
import { CheckIcon, Rail } from "../art.tsx";
import { t, tData, type Text } from "../i18n.ts";
import { createWallet, invoke, savedAddress } from "../wallet.ts";

interface Props { config: Config; rates: Rates }
interface Gift { meals: number; city: City | null; at: string; hash: string }
const MAX_MEALS = 5;
const PLACES: (City | null)[] = ["istanbul", "santiago", null];
const placeName = (c: City | null) => (c ? tData(CITIES[c].label) : t("En çok nerede gerekiyorsa"));

export function Give({ config, rates }: Props) {
  const giftKey = `askida.birakilan.${config.contract}`;
  const [gift, setGift] = useState<Gift | null>(() => JSON.parse(localStorage.getItem(giftKey) ?? "null"));
  const [city, setCity] = useState<City | null>("istanbul");
  const [from, setFrom] = useState<City>("santiago"); // bağışçının ülkesi: hangi parayla ödediği
  const [meals, setMeals] = useState(1);
  const [step, setStep] = useState<Text | "">("");
  const [error, setError] = useState("");
  const feed = useFeed();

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
            <h1>{t("Askıya kaç öğün asalım?")}</h1>
            <p className="lead">{t("Şehri ve öğün sayısını seç, tutarı kendi paranla gör.")}</p>
            <Rail count={meals} />
          </div>

          <div className="card">
            <div aria-live="polite">
              {gift && (
                <div className="paid">
                  <p className="big"><CheckIcon />{t("{n} öğün bıraktın", { n: gift.meals })}</p>
                  <p>
                    {since
                      ? gift.city
                        ? t("O zamandan beri {city} askısından {n} öğün alındı.", { city: placeName(gift.city), n: since })
                        : t("O zamandan beri askıdan {n} öğün alındı.", { n: since })
                      : t("Biri askıdan bir öğün aldığında burada göreceksin.")}
                  </p>
                  <a href={`https://stellar.expert/explorer/testnet/tx/${gift.hash}`} target="_blank" rel="noreferrer">{t("İşlemi zincirde gör")}</a>
                </div>
              )}
            </div>

            <fieldset disabled={!!step}>
              <legend>{t("Nereye")}</legend>
              <div className="options">
                {PLACES.map((p) => (
                  <button key={p ?? "ortak"} aria-pressed={p === city} onClick={() => setCity(p)}>{placeName(p)}</button>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={!!step}>
              <legend>{t("Kaç öğün")}</legend>
              <div className="stepper">
                <button aria-label={t("Bir öğün azalt")} disabled={meals === 1} onClick={() => setMeals(meals - 1)}>−</button>
                <output aria-live="polite">{meals}</output>
                <button aria-label={t("Bir öğün artır")} disabled={meals === MAX_MEALS} onClick={() => setMeals(meals + 1)}>+</button>
              </div>
            </fieldset>

            <fieldset disabled={!!step}>
              <legend>{t("Hangi parayla")}</legend>
              <div className="options">
                <button aria-pressed={from === "santiago"} onClick={() => setFrom("santiago")}>{t("Şili pesosu")}</button>
                <button aria-pressed={from === "istanbul"} onClick={() => setFrom("istanbul")}>{t("Türk lirası")}</button>
              </div>
            </fieldset>

            <p className="sum"><span>{t("Toplam")}</span><span className="big">{inMoney(amount, from)}</span></p>
            {error && <p className="error" role="alert">{tData(error)}</p>}
            <button className="primary" disabled={!!step} onClick={give}>{t(step || "Askıya bırak")}</button>
            <p className="quiet">
              {t("Banka ödemesi simülasyondur, senden para alınmaz. Karşılığı olan test parası ise zincirde gerçekten havuza gider.")}
              {!savedAddress() && ` ${t("İlk seferde telefonun parmak izi, Face ID veya ekran kilidini birkaç kez sorar.")}`}
            </p>
          </div>
        </div>
      </section>

      <Activity config={config} rates={rates} refreshKey={gift?.hash} />
    </>
  );
}
