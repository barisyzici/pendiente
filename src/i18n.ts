// Dil: ekrandaki metinlerin anahtarı Türkçe cümlenin kendisidir. İngilizcesi burada, İspanyolcası es.ts içindedir.
// t() yalnızca sözlükte olan metni kabul eder; çevirisi unutulan metin derlemede hata verir.
import { ES, ES_DATA } from "./es.ts";

export const LANGS = { tr: "Türkçe", en: "English", es: "Español" } as const;
export type Lang = keyof typeof LANGS;
const KEY = "askida.dil";

const EN = {
  // Menü ve genel
  "Ana menü": "Main menu",
  "Dil": "Language",
  "Askıya bırak": "Leave a meal",
  "Askıdan al": "Pick a meal",
  "Kasa": "Till",
  "Yükleniyor…": "Loading…",
  "Sunucuya ulaşılamadı.": "Could not reach the server.",
  "Tekrar dene": "Try again",
  "Stellar test ağında çalışan bir demo. Dükkânlar örnektir, gerçek para kullanılmaz.": "A demo on the Stellar test network. The shops are examples and no real money is used.",
  "Kur: Reflector.": "Exchange rates: Reflector.",
  "Kur: sabit (Reflector'a ulaşılamadı).": "Exchange rates: fixed (Reflector could not be reached).",
  "Deneme kopyası: ödemeler test XLM'i ile yapılıyor.": "Trial copy: payments use test XLM.",
  "Askıda {n} öğün": "{n} meal{s} on the hook",
  "İşlemi zincirde gör": "See it on the blockchain",
  "Şu an okunamıyor": "Can't be read right now",
  "İstanbul": "Istanbul",
  "Santiago": "Santiago",
  "{n} öğün": "{n} meal{s}",

  // Açılış
  "Bir öğün bırak, dünyanın öbür ucunda biri yesin.": "Leave a meal. Someone across the world will eat it.",
  "Santiago'dan bıraktığın öğünü İstanbul'da biri, mahallesindeki dükkândan kendi seçerek alır. Ya da tam tersi.": "You leave it in Santiago, and someone in Istanbul picks their own lunch at a shop in their neighbourhood. Or the other way round.",
  "Nasıl çalışıyor?": "How it works",
  "Sen bırakırsın": "You leave a meal",
  "Kendi paranla ödersin. Bağış, harcanana kadar kontratta dolar karşılığı bekler.": "You pay in your own currency. Until it is used, your gift waits in the contract as digital dollars.",
  "Biri seçer": "Someone chooses",
  "Davet koduyla kayıtlı biri dükkânı ve yemeği kendi seçer, kasada QR kodunu gösterir.": "Someone registered with an invite code picks the shop and the dish, then shows a QR code at the till.",
  "Esnaf parasını alır": "The shop gets paid",
  "Para o anda dükkâna geçer. Yemeği alanın adı hiçbir yere yazılmaz.": "The money reaches the shop at that moment. The name of the person eating is never recorded.",
  "Hakkımızda": "About us",
  "İki uzak ülke, aynı gelenek.": "Two distant countries, one tradition.",
  "Türkiye'de fırından iki ekmek parası ödeyip birini askıya bırakırsın. Sonra gelen biri onu alır, kimin bıraktığını bilmez. Latin Amerika'da aynı incelik kahveyle yapılır, adı café pendiente.": "In Türkiye you can pay for two loaves at the bakery and leave one \"on the hook\". Someone takes it later and never learns who left it. In Latin America people do the same with coffee and call it café pendiente.",
  "Askıda bu iki geleneği birbirine bağlıyor. Bir ülkede bırakılan öğün, başka bir ülkede bir esnaf lokantasında yeniyor.": "Askıda connects the two. A meal left in one country is eaten at a small neighbourhood shop in another.",
  "Seçim yiyenin": "The choice is theirs",
  "Koli ya da sabit menü yok. Herkes canının çektiğini, kendi mahallesinden seçer.": "No parcels and no fixed menu. People choose what they feel like, close to home.",
  "Para esnafın": "The money goes to the shop",
  "Bağış aracılarda dolaşmaz. Her öğünün parası doğrudan onu pişiren dükkâna gider.": "Gifts don't pass from hand to hand. The price of each meal goes straight to the shop that cooked it.",
  "Hesap herkese açık": "The books are open",
  "Havuza giren ve çıkan her kuruş Stellar ağında görünür. Kimsenin adı görünmez.": "Every cent going in and out of the pool is visible on the Stellar network. Nobody's name is.",
  "Merak edilenler": "Questions people ask",
  "Kimler askıdan alabilir?": "Who can pick a meal?",
  "Bir derneğin, belediyenin ya da öğrenci kulübünün davet kodu verdiği kişiler. Kod bir kez kullanılır, sonrasında herkes günde bir öğün alabilir.": "People who receive an invite code from an association, a municipality or a student club. Each code works once. After that, everyone can take one meal a day.",
  "Öğün alınmazsa para ne olur?": "What if a meal isn't picked up?",
  "QR kodu 30 dakika geçerlidir. Süre dolarsa ayrılan para askıya geri döner.": "The QR code is valid for 30 minutes. If it runs out, the money goes back on the hook.",
  "Neden Stellar?": "Why Stellar?",
  "Bağış ülke değiştirirken kimsenin hesabında beklemez, esnaf saniyeler içinde parasını alır ve her öğün herkes tarafından denetlenebilir.": "A gift doesn't sit in anyone's account while it crosses a border, the shop is paid within seconds, and anyone can check every meal.",
  "Bu gerçek para mı?": "Is this real money?",
  "Hayır. Askıda, Build Your Bridge hackathonu için yapılmış bir demo. Zincirdeki işlemler gerçek ama test parasıyla yapılıyor. Banka ödemeleri simülasyon.": "No. Askıda is a demo built for the Build Your Bridge hackathon. The blockchain transactions are real but use test money. Bank payments are simulated.",
  "Kaynak kodunu GitHub'da gör": "See the source code on GitHub",

  // Askının durumu ve akış
  "Askıda şu an": "On the hook now",
  "Son hareketler": "Latest activity",
  "Henüz bir hareket yok. İlk öğünü sen bırakabilirsin.": "Nothing here yet. You could leave the first meal.",
  "Akış şu an okunamıyor.": "Activity can't be read right now.",
  "{city}: biri {value} değerinde bir öğün aldı": "Someone in {city} picked a meal worth {value}",
  "{city} askısına {value} bırakıldı": "{value} left on the hook in {city}",
  "Ortak askıya {value} bırakıldı": "{value} left wherever it is needed most",
  "az önce": "just now",

  // Askıya bırak
  "Askıya kaç öğün asalım?": "How many meals shall we hang?",
  "Şehri ve öğün sayısını seç, tutarı kendi paranla gör.": "Choose a city and the number of meals, and see the price in your own currency.",
  "{n} öğün bıraktın": "You left {n} meal{s}",
  "O zamandan beri {city} askısından {n} öğün alındı.": "Since then, {n} meal{s} picked in {city}.",
  "O zamandan beri askıdan {n} öğün alındı.": "Since then, {n} meal{s} picked.",
  "Biri askıdan bir öğün aldığında burada göreceksin.": "You will see it here when someone picks a meal.",
  "Nereye": "Where to",
  "En çok nerede gerekiyorsa": "Wherever it is needed most",
  "Kaç öğün": "How many meals",
  "Bir öğün azalt": "One meal fewer",
  "Bir öğün artır": "One meal more",
  "Hangi parayla": "Pay in",
  "Şili pesosu": "Chilean pesos",
  "Türk lirası": "Turkish lira",
  "Toplam": "Total",
  "Passkey oluşturuluyor…": "Creating your passkey…",
  "Ödeme alınıyor (simülasyon)…": "Taking payment (simulated)…",
  "Askıya bırakılıyor…": "Hanging it up…",
  "Banka ödemesi simülasyondur, senden para alınmaz. Karşılığı olan test parası ise zincirde gerçekten havuza gider.": "The bank payment is simulated and you are not charged. The matching test money really does go to the pool on the blockchain.",
  "İlk seferde telefonun parmak izi, Face ID veya ekran kilidini birkaç kez sorar.": "The first time, your phone asks for your fingerprint, Face ID or screen lock a few times.",

  // Askıdan al
  "Biri senin için askıya bir öğün bıraktı.": "Someone left a meal for you.",
  "Davet kodunu bir kez gir. Sonra her gün, seçtiğin dükkândan seçtiğin öğünü al.": "Enter your invite code once. Then, every day, pick the meal you like from the shop you like.",
  "Davet kodu": "Invite code",
  "Bekleniyor…": "Waiting…",
  "Kayıt ol": "Register",
  "Davet kodun yok mu?": "No invite code?",
  "Bana deneme kodu ver": "Give me a demo code",
  "Yalnızca demo için. Gerçekte kodu dernek veya kulüp verir.": "For the demo only. In real life, an association or club hands out the code.",
  "Şifre yok. Telefonun parmak izi, Face ID veya ekran kilidini birkaç kez sorar.": "No password. Your phone asks for your fingerprint, Face ID or screen lock a few times.",
  "Daha önce kayıt oldum": "I have registered before",
  "Adını ya da telefonunu sormuyoruz. Kodu sana derneğin veya kulübün verir.": "We don't ask for your name or phone number. Your association or club gives you the code.",
  "Cüzdanın duruyor ama henüz kayıtlı değil. Davet kodunu girip kayıt ol.": "Your wallet is there but not registered yet. Enter your invite code to register.",
  "Askıda hesabın bulunamadı. Biraz sonra tekrar dene ya da davet koduyla kayıt ol.": "We couldn't find your Askıda account. Try again in a moment, or register with an invite code.",
  "Şehir": "City",
  "Askıya şu an bakılamıyor.": "The hook can't be checked right now.",
  "Askıya bakılıyor…": "Checking the hook…",
  "{city} askısında yaklaşık {n} öğün var.": "About {n} meal{s} on the hook in {city}.",
  "{city} askısında az para kaldı.": "Only a little is left on the hook in {city}.",
  "{city} askısı şu an boş.": "The hook in {city} is empty right now.",
  "Bugünkü öğününü aldın. Yarın yine bekleriz.": "You've had today's meal. See you tomorrow.",
  "Ayrılıyor…": "Setting it aside…",
  "Afiyet olsun!": "Enjoy your meal!",
  "{shop} parasını aldı. Yarın yeni bir öğün seçebilirsin.": "{shop} has been paid. You can pick another meal tomorrow.",
  "Dükkânlara dön": "Back to the shops",
  "Bu kodun süresi doldu.": "This code has expired.",
  "Öğünün parası askıya dönüyor, hakkın duruyor. Yeniden seçebilirsin.": "The money is going back on the hook and you still have today's meal. You can choose again.",
  "Yeniden seç": "Choose again",
  "Bu kodu kasada göster.": "Show this code at the till.",
  "Kasada okutulacak QR kodu": "QR code to scan at the till",
  "{time} içinde kullan": "Use within {time}",
  "Süre şu an okunamıyor, kod yine de geçerli.": "The time left can't be read right now, but the code still works.",
  "Süre okunuyor…": "Checking the time left…",
  "Tek cihazla mı deniyorsun?": "Trying this on one device?",
  "Kasaya bu kodla geç (demo)": "Go to the till with this code (demo)",
  "Kamera okumuyor mu?": "Camera not reading it?",
  "Bu metni kasadaki kutuya yapıştır:": "Paste this text into the box at the till:",

  // Kasa
  "Dükkân (demo)": "Shop (demo)",
  "Bugünkü toplam": "Today's total",
  "Ödeme al": "Take a payment",
  "{amount} alındı": "{amount} received",
  "Müşterinin ekranına dön": "Back to the customer's screen",
  "Müşterinin kodu hazır. Esnaf gibi ödemeyi al.": "The customer's code is ready. Take the payment as the shop would.",
  "Ödeme alınıyor…": "Taking payment…",
  "QR okut": "Scan QR",
  "Kamera yoksa kodu yapıştır": "No camera? Paste the code",
  "Ödemeyi al": "Take payment",
  "Kamera açılamadı. İzin ver ya da kodu aşağıya yapıştır.": "The camera couldn't be opened. Allow access, or paste the code below.",
  "Vazgeç": "Cancel",
  "Kasadaki para": "Money in the till",
  "Aktarılıyor…": "Sending…",
  "Bankama aktar": "Send to my bank",
  "Banka aktarımı şu an kapalı. Ödeme almaya devam edebilirsin.": "Bank transfers are unavailable right now. You can keep taking payments.",
  "{amount} yolda": "{amount} on its way",
  "{amount} hesaba geçti": "{amount} in your account",
  "{amount} tamamlanamadı": "{amount} could not be completed",
  "Aktarım": "Transfer",
  "kesinti {fee} TL": "fee {fee} TL",
  "Çevirme işlemi test ortamındaki TR Mock Anchor ile yapılır. Banka hesabı ve havale simülasyondur.": "The conversion runs on TR Mock Anchor, a test service. The bank account and the transfer are simulated.",
  "Peso olarak bankaya aktarma henüz yok, yol haritasında.": "Sending pesos to a bank isn't available yet. It is on our roadmap.",
} as const;

// Sunucudan, kontrattan ve menülerden gelen metinler.
const EN_DATA = {
  "Bu davet kodu geçersiz ya da daha önce kullanılmış.": "This invite code is not valid or has already been used.",
  "Bu cihaz zaten kayıtlı.": "This device is already registered.",
  "Önce davet koduyla kayıt olmalısın.": "You need to register with an invite code first.",
  "Bu dükkân şu anda askıya kapalı.": "This shop isn't taking part right now.",
  "Bu öğün şehrin üst sınırını aşıyor.": "This meal costs more than the limit for this city.",
  "Bu dükkânın bugünkü askısı doldu. Başka bir dükkân seçebilirsin.": "This shop has reached its limit for today. You can choose another shop.",
  "Askıda bu öğüne yetecek para kalmadı. Daha uygun bir öğün seçebilirsin.": "There isn't enough on the hook for this meal. You can choose a cheaper one.",
  "Böyle bir kupon yok.": "There is no such voucher.",
  "Bu kupon başka bir dükkân için alınmış.": "This voucher is for another shop.",
  "Bu kupon daha önce kullanılmış ya da iptal olmuş.": "This voucher has already been used or cancelled.",
  "Bu kuponun süresi dolmuş.": "This voucher has expired.",
  "QR kodu doğrulanamadı.": "The QR code could not be verified.",
  "İmza doğrulanamadı. Tekrar dene.": "The signature could not be verified. Try again.",
  "Stellar ağına ulaşılamadı. Biraz sonra tekrar dene.": "The Stellar network could not be reached. Try again in a moment.",
  "Sunucuya ulaşılamadı. Biraz sonra tekrar dene.": "Could not reach the server. Try again in a moment.",
  "İşlem ağ tarafından kabul edilmedi.": "The network did not accept the transaction.",
  "Parmak izi, Face ID veya ekran kilidi onaylanmadı. Tekrar deneyebilirsin.": "Your fingerprint, Face ID or screen lock was not confirmed. You can try again.",
  "Önce kayıt olmalısın.": "You need to register first.",
  "Aktarım zaten sürüyor.": "A transfer is already in progress.",
  "Kasada aktarılacak para yok.": "There is no money in the till to send.",
  "Banka aktarımı şu an kapalı. Paran kasanda duruyor, daha sonra tekrar deneyebilirsin.": "Bank transfers are unavailable right now. Your money is still in the till and you can try again later.",
  "Dükkân bulunamadı.": "Shop not found.",
  "Bu dükkân için banka aktarımı yok.": "Bank transfers aren't available for this shop.",
  "Geçersiz istek.": "Invalid request.",
  "Demo için tutar çok yüksek.": "The amount is too high for the demo.",
  "Demo hesabındaki test parası bitti. Daha az öğün seçmeyi dene.": "The demo account is out of test money. Try fewer meals.",
  "Desteklenmeyen işlem.": "Unsupported transaction.",
  "Kullanıcı imzası eksik.": "The user's signature is missing.",
  "Bu bir Askıda QR kodu değil.": "This is not an Askıda QR code.",
  "Deneme kodları bitti. Davet kodun varsa onu kullanabilirsin.": "We are out of demo codes. If you have an invite code, you can use it.",
  "Simit ve çay": "Simit and tea",
  "Peynirli börek": "Cheese börek",
  "Kahvaltı tabağı": "Breakfast plate",
  "Mercimek çorbası, ekmek": "Lentil soup and bread",
  "Kuru fasulye, pilav": "White beans and rice",
  "Tavuk sote, salata": "Chicken sauté and salad",
};

export type Text = keyof typeof EN;
export type DataText = keyof typeof EN_DATA;

function initial(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved && Object.hasOwn(LANGS, saved)) return saved as Lang;
  const device = navigator.language.slice(0, 2).toLowerCase();
  return Object.hasOwn(LANGS, device) ? (device as Lang) : "en";
}
let lang: Lang = initial();
document.documentElement.lang = lang;

export const currentLang = () => lang;
export function setLang(next: Lang) {
  lang = next;
  localStorage.setItem(KEY, next);
  document.documentElement.lang = next;
}

/** Metni seçili dilde verir. {ad} yerlerini doldurur; {s} çoğul ekidir. */
export function t(text: Text, values: Record<string, string | number> = {}): string {
  const template: string = lang === "tr" ? text : lang === "en" ? EN[text] : ES[text];
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    name === "s" ? (values.n === 1 ? "" : "s") : String(values[name]));
}

/** Sunucudan veya kontrattan gelen metin; çevirisi yoksa olduğu gibi gösterilir. */
export function tData(text: string): string {
  if (lang === "tr") return text;
  const code = /^İşlem reddedildi \(kod (\d+)\)\.$/.exec(text)?.[1];
  if (code) return lang === "en" ? `The transaction was rejected (code ${code}).` : `La transacción fue rechazada (código ${code}).`;
  const words: Record<string, string> = lang === "en" ? { ...EN, ...EN_DATA } : { ...ES, ...ES_DATA };
  return words[text] ?? text;
}
