// Açılış: projenin ne olduğunu anlatır, iki ana işe yönlendirir.
import { Activity } from "../Activity.tsx";
import { CheckIcon, GiveIcon, Rail, TakeIcon, TillIcon } from "../art.tsx";
import { t, type Text } from "../i18n.ts";
import type { Config, Rates } from "../../shared/askida.ts";

const STEPS: [typeof GiveIcon, Text, Text][] = [
  [GiveIcon, "Sen bırakırsın", "Kendi paranla ödersin. Bağış, harcanana kadar kontratta dolar karşılığı bekler."],
  [TakeIcon, "Biri seçer", "Davet koduyla kayıtlı biri dükkânı ve yemeği kendi seçer, kasada QR kodunu gösterir."],
  [TillIcon, "Esnaf parasını alır", "Para o anda dükkâna geçer. Yemeği alanın adı hiçbir yere yazılmaz."],
];
const VALUES: [Text, Text][] = [
  ["Seçim yiyenin", "Koli ya da sabit menü yok. Herkes canının çektiğini, kendi mahallesinden seçer."],
  ["Para esnafın", "Bağış aracılarda dolaşmaz. Her öğünün parası doğrudan onu pişiren dükkâna gider."],
  ["Hesap herkese açık", "Havuza giren ve çıkan her kuruş Stellar ağında görünür. Kimsenin adı görünmez."],
];
const QUESTIONS: [Text, Text][] = [
  ["Kimler askıdan alabilir?", "Bir derneğin, belediyenin ya da öğrenci kulübünün davet kodu verdiği kişiler. Kod bir kez kullanılır, sonrasında herkes günde bir öğün alabilir."],
  ["Öğün alınmazsa para ne olur?", "QR kodu 30 dakika geçerlidir. Süre dolarsa ayrılan para askıya geri döner."],
  ["Neden Stellar?", "Bağış ülke değiştirirken kimsenin hesabında beklemez, esnaf saniyeler içinde parasını alır ve her öğün herkes tarafından denetlenebilir."],
  ["Bu gerçek para mı?", "Hayır. Askıda, Build Your Bridge hackathonu için yapılmış bir demo. Zincirdeki işlemler gerçek ama test parasıyla yapılıyor. Banka ödemeleri simülasyon."],
];

export function Home({ config, rates }: { config: Config; rates: Rates }) {
  return (
    <>
      <section className="hero home">
        <div className="wrap">
          <h1>{t("Bir öğün bırak, dünyanın öbür ucunda biri yesin.")}</h1>
          <p className="lead">{t("Santiago'dan bıraktığın öğünü İstanbul'da biri, mahallesindeki dükkândan kendi seçerek alır. Ya da tam tersi.")}</p>
          <div className="actions">
            <a className="button gold" href="#/birak">{t("Askıya bırak")}</a>
            <a className="button ghost" href="#/al">{t("Askıdan al")}</a>
          </div>
          <Rail count={8} slots={9} />
        </div>
      </section>

      <section className="band white" aria-labelledby="hakkimizda">
        <div className="wrap about">
          <div>
            <h2 id="hakkimizda">{t("Hakkımızda")}</h2>
            <p className="statement">{t("İki uzak ülke, aynı gelenek.")}</p>
            <p>{t("Türkiye'de fırından iki ekmek parası ödeyip birini askıya bırakırsın. Sonra gelen biri onu alır, kimin bıraktığını bilmez. Latin Amerika'da aynı incelik kahveyle yapılır, adı café pendiente.")}</p>
            <p>{t("Askıda bu iki geleneği birbirine bağlıyor. Bir ülkede bırakılan öğün, başka bir ülkede bir esnaf lokantasında yeniyor.")}</p>
          </div>
          <ul className="values">
            {VALUES.map(([title, text]) => (
              <li key={title}><CheckIcon /><div><h3>{t(title)}</h3><p>{t(text)}</p></div></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band nar">
        <div className="wrap">
          <h2>{t("Nasıl çalışıyor?")}</h2>
          <ol className="steps">
            {STEPS.map(([Icon, title, text]) => (
              <li key={title}><Icon /><h3>{t(title)}</h3><p>{t(text)}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <Activity config={config} rates={rates} />

      <section className="band white">
        <div className="wrap faq">
          <h2>{t("Merak edilenler")}</h2>
          <div>
            {QUESTIONS.map(([question, answer]) => (
              <details key={question}><summary>{t(question)}</summary><p>{t(answer)}</p></details>
            ))}
            <p><a href="https://github.com/barisyzici/pendiente" target="_blank" rel="noreferrer">{t("Kaynak kodunu GitHub'da gör")}</a></p>
          </div>
        </div>
      </section>
    </>
  );
}
