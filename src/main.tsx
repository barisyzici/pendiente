import "@fontsource-variable/figtree";
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Config, Rates } from "../shared/askida.ts";
import { get, useLive } from "./api.ts";
import { GiveIcon, Logo, TakeIcon, TillIcon } from "./art.tsx";
import { Give } from "./screens/Give.tsx";
import { Kasa } from "./screens/Kasa.tsx";
import { Take } from "./screens/Take.tsx";
import "./style.css";

function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const f = () => setRoute(location.hash);
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const app = useLive(
    () => Promise.all([get<Config>("/api/config"), get<Rates>("/api/rates")]), [], 5 * 60_000);
  const screen = route === "#/kasa" ? "kasa" : route === "#/al" ? "al" : "birak";
  const link = (to: typeof screen, label: string, icon: ReactNode) => (
    <a href={to === "birak" ? "#/" : `#/${to}`} aria-current={to === screen ? "page" : undefined}>{icon}{label}</a>
  );
  const Screen = { birak: Give, al: Take, kasa: Kasa }[screen];

  return (
    <>
      <header>
        <div className="wrap">
          <a className="brand" href="#/"><Logo />Askıda <small>Pendiente</small></a>
          <nav aria-label="Ana menü">
            {link("birak", "Askıya bırak", <GiveIcon />)}
            {link("al", "Askıdan al", <TakeIcon />)}
            {link("kasa", "Kasa", <TillIcon />)}
          </nav>
        </div>
      </header>
      <main>
        {app.data ? (
          <Screen config={app.data[0]} rates={app.data[1]} />
        ) : app.failed ? (
          <div className="wrap body">
            <p className="error" role="alert">
              Sunucuya ulaşılamadı. <button className="link" onClick={app.refresh}>Tekrar dene</button>
            </p>
          </div>
        ) : (
          <div className="hero"><p className="wrap">Yükleniyor…</p></div>
        )}
      </main>
      <footer>
        <div className="wrap">
        Stellar test ağında çalışan bir demo. Dükkânlar örnektir, gerçek para kullanılmaz.
        {app.data && (app.data[1].source === "reflector" ? " Kur: Reflector." : " Kur: sabit (Reflector'a ulaşılamadı).")}
        {app.data?.[0].token === "xlm" && " Deneme kopyası: ödemeler test XLM'i ile yapılıyor."}
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
