import "@fontsource-variable/bricolage-grotesque";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Config, Rates } from "../shared/askida.ts";
import { get, useLive } from "./api.ts";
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
  const link = (to: typeof screen, label: string) => (
    <a href={to === "birak" ? "#/" : `#/${to}`} aria-current={to === screen ? "page" : undefined}>{label}</a>
  );
  const Screen = { birak: Give, al: Take, kasa: Kasa }[screen];

  return (
    <>
      <header>
        <a className="brand" href="#/">Askıda</a>
        <nav>
          {link("birak", "Askıya bırak")}
          {link("al", "Askıdan al")}
          {link("kasa", "Kasa")}
        </nav>
      </header>
      <main>
        {app.data ? (
          <Screen config={app.data[0]} rates={app.data[1]} />
        ) : app.failed ? (
          <p className="error" role="alert">
            Sunucuya ulaşılamadı. <button className="link" onClick={app.refresh}>Tekrar dene</button>
          </p>
        ) : (
          <p className="quiet">Yükleniyor…</p>
        )}
      </main>
      <footer>
        Stellar test ağında çalışan bir demo. Dükkânlar örnektir, gerçek para kullanılmaz.
        {app.data && (app.data[1].source === "reflector" ? " Kur: Reflector." : " Kur: sabit (Reflector'a ulaşılamadı).")}
        {app.data?.[0].token === "xlm" && " Deneme kopyası: ödemeler test XLM'i ile yapılıyor."}
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
