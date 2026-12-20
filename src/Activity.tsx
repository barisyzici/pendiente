// Askıda kaç öğün var ve zincirdeki son hareketler. Açılışta ve "Askıya bırak" ekranında görünür.
import {
  CITIES, averageMeal, money, reads, toLocal, type City, type Config, type FeedItem, type Rates,
} from "../shared/askida.ts";
import { get, useLive } from "./api.ts";
import { GiveIcon, TakeIcon } from "./art.tsx";
import { currentLang, t, tData } from "./i18n.ts";

export const useFeed = (refreshKey?: string) => useLive(() => get<FeedItem[]>("/api/feed"), [refreshKey], 6000);
const cityName = (c: City) => tData(CITIES[c].label);

/** `refreshKey` değişince (ör. yeni bağışta) veriler beklemeden yenilenir. */
export function Activity({ config, rates, refreshKey }: { config: Config; rates: Rates; refreshKey?: string }) {
  const feed = useFeed(refreshKey);
  // Şehir seçilmeden bırakılanlar iki şehirde de kullanılabilir.
  const pools = useLive(async () => {
    const r = reads(config.contract);
    const [istanbul, santiago, general] = await Promise.all([r.pool("istanbul"), r.pool("santiago"), r.pool(null)]);
    return { istanbul: istanbul + general, santiago: santiago + general };
  }, [config.contract, refreshKey], 15_000);

  const inMoney = (units: bigint, place: City) =>
    money(toLocal(units, rates.perUsd[CITIES[place].currency]), place);

  return (
    <div className="wrap body wide-right">
      <section className="card pools" aria-labelledby="askida">
        <h2 id="askida">{t("Askıda şu an")}</h2>
        {(Object.keys(CITIES) as City[]).map((c) => {
          const left = pools.data?.[c];
          return (
            <div className="pool" key={c}>
              <p>
                <strong>{cityName(c)}</strong><br />
                <span className="quiet">{left !== undefined ? inMoney(left, c) : pools.failed ? t("Şu an okunamıyor") : "…"}</span>
              </p>
              {left !== undefined && <p className="big">{t("{n} öğün", { n: Number(left / averageMeal(config, rates, c)) })}</p>}
            </div>
          );
        })}
      </section>

      <section className="card" aria-labelledby="akis">
        <h2 id="akis">{t("Son hareketler")}</h2>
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
          <p>{feed.data ? t("Henüz bir hareket yok. İlk öğünü sen bırakabilirsin.") : feed.failed ? t("Akış şu an okunamıyor.") : t("Yükleniyor…")}</p>
        )}
      </section>
    </div>
  );
}

function describe(i: FeedItem, inMoney: (units: bigint, place: City) => string) {
  const value = inMoney(BigInt(i.amount), i.city ?? "istanbul");
  if (!i.city) return t("Ortak askıya {value} bırakıldı", { value });
  const city = cityName(i.city);
  return i.kind === "eaten"
    ? t("{city}: biri {value} değerinde bir öğün aldı", { city, value })
    : t("{city} askısına {value} bırakıldı", { city, value });
}

function ago(at: string) {
  const relative = new Intl.RelativeTimeFormat(currentLang(), { numeric: "auto", style: "short" });
  const minutes = Math.round((Date.parse(at) - Date.now()) / 60_000);
  if (minutes > -1) return t("az önce");
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  return hours > -24 ? relative.format(hours, "hour") : relative.format(Math.round(hours / 24), "day");
}
