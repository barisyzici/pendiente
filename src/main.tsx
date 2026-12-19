import "@fontsource-variable/figtree";
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Config, Rates } from "../shared/askida.ts";
import { get, useLive } from "./api.ts";
import { GiveIcon, Logo, TakeIcon, TillIcon } from "./art.tsx";
import { currentLang, setLang, t, type Lang, type Text } from "./i18n.ts";
import { Give } from "./screens/Give.tsx";
import { Home } from "./screens/Home.tsx";
import { Kasa } from "./screens/Kasa.tsx";
import { Take } from "./screens/Take.tsx";
import "./style.css";

function App() {
  const [route, setRoute] = useState(location.hash);
  const [lang, showLang] = useState<Lang>(currentLang);
  useEffect(() => {
    const f = () => { setRoute(location.hash); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const app = useLive(
    () => Promise.all([get<Config>("/api/config"), get<Rates>("/api/rates")]), [], 5 * 60_000);
  const screen = route === "#/kasa" ? "kasa" : route === "#/al" ? "al" : route === "#/birak" ? "birak" : "acilis";
  const link = (to: typeof screen, label: Text, icon: ReactNode) => (
    <a href={`#/${to}`} aria-current={to === screen ? "page" : undefined}>{icon}{t(label)}</a>
  );
  const Screen = { acilis: Home, birak: Give, al: Take, kasa: Kasa }[screen];

  return (
    <>
      <header>
        <div className="wrap">
          <a className="brand" href="#/"><Logo />Askıda <small>Pendiente</small></a>
          <nav aria-label={t("Ana menü")}>
            {link("birak", "Askıya bırak", <GiveIcon />)}
            {link("al", "Askıdan al", <TakeIcon />)}
            {link("kasa", "Kasa", <TillIcon />)}
          </nav>
          <div className="langs" role="group" aria-label={t("Dil")}>
            {(["tr", "en"] as const).map((l) => (
              <button key={l} lang={l} aria-label={l === "tr" ? "Türkçe" : "English"} aria-pressed={l === lang}
                onClick={() => { setLang(l); showLang(l); }}>{l.toUpperCase()}</button>
            ))}
          </div>
        </div>
      </header>
      <main>
        {app.data ? (
          <Screen config={app.data[0]} rates={app.data[1]} />
        ) : app.failed ? (
          <div className="wrap body">
            <p className="error" role="alert">
              {t("Sunucuya ulaşılamadı.")} <button className="link" onClick={app.refresh}>{t("Tekrar dene")}</button>
            </p>
          </div>
        ) : (
          <div className="hero"><p className="wrap">{t("Yükleniyor…")}</p></div>
        )}
      </main>
      <footer>
        <div className="wrap">
        {t("Stellar test ağında çalışan bir demo. Dükkânlar örnektir, gerçek para kullanılmaz.")}{" "}
        {app.data && t(app.data[1].source === "reflector" ? "Kur: Reflector." : "Kur: sabit (Reflector'a ulaşılamadı).")}
        {app.data?.[0].token === "xlm" && ` ${t("Deneme kopyası: ödemeler test XLM'i ile yapılıyor.")}`}
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
