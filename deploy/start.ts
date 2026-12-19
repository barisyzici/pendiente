// Yayındaki başlatıcı: anchor'ı ve uygulamayı birlikte çalıştırır.
// Anchor çökerse yeniden başlar, uygulama bu sırada ödeme almaya devam eder. Uygulama çökerse paket kapanır.
import { spawn, type ChildProcess } from "node:child_process";
import { checkSecrets } from "./secrets.ts";

checkSecrets();
const { PATH, NODE_ENV, PORT = "10000", BANK_SECRET } = process.env;
const ANCHOR = "localhost:8787";
let stopping = false;
let anchor: ChildProcess;

function startAnchor() {
  anchor = spawn("node", ["dist/src/index.js"], {
    cwd: "/anchor",
    stdio: "inherit",
    // Anchor'a yalnızca kendi hazinesinin anahtarını veririz; sponsor ve dükkân anahtarlarını görmez.
    env: {
      PATH, NODE_ENV, PORT: "8787", PUBLIC_URL: `http://${ANCHOR}`, STELLAR_MODE: "live",
      MIN_ONRAMP_TRY: "0", MIN_OFFRAMP_USDC: "0", TREASURY_SECRET: BANK_SECRET,
    },
  });
  anchor.on("exit", (code) => {
    if (stopping) return;
    console.error(`Anchor kapandı (${code}), 5 saniye sonra yeniden başlıyor.`);
    setTimeout(startAnchor, 5000);
  });
}
startAnchor();

const app = spawn("node", ["server/index.ts"], {
  stdio: "inherit",
  env: { ...process.env, API_PORT: PORT, ANCHOR_DOMAIN: ANCHOR },
});

function stop(code: number) {
  stopping = true;
  anchor.kill();
  app.kill();
  process.exit(code);
}
app.on("exit", (code) => stop(code ?? 1));
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
