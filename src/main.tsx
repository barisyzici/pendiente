import "@fontsource-variable/bricolage-grotesque";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Config, Rates } from "../shared/askida.ts";
import { get, useLive } from "./api.ts";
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
  const kasa = route === "#/kasa";

  return (
    <>
      <header>
        <a className="brand" href="#/">Askıda</a>
        <nav>
          <a href="#/" aria-current={kasa ? undefined : "page"}>Askıdan al</a>
          <a href="#/kasa" aria-current={kasa ? "page" : undefined}>Esnaf kasası</a>
        </nav>
      </header>
      <main>
        {app.data ? (
          kasa ? <Kasa config={app.data[0]} rates={app.data[1]} /> : <Take config={app.data[0]} rates={app.data[1]} />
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
