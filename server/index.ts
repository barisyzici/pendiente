// Küçük sunucu: işlem ücretlerini öder, demo dükkânları adına kasada imzalar, kuru getirir.
import { readFileSync } from "node:fs";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Address, Asset, Keypair, StrKey, xdr } from "@stellar/stellar-sdk";
import { Hono } from "hono";
import { WALLET_WASM_HASH, arg, callFunction, friendlyError, parseQr, read, send } from "../shared/askida.ts";
import type { Config } from "../shared/askida.ts";
import { createBankTransfer } from "./bank.ts";
import { createDemoCodes } from "./demo-codes.ts";
import { startExpiryWatch } from "./expire.ts";
import { createFeed } from "./feed.ts";
import { MENUS } from "./menus.ts";
import { getRates } from "./rates.ts";

const token = process.env.DEPLOYMENT === "xlm" ? "xlm" : "usdc";
const deployment = JSON.parse(readFileSync(`deployments/testnet-${token}.json`, "utf8"));
const sponsor = Keypair.fromSecret(process.env.SPONSOR_SECRET!);
// Bağışçının peso veya TL ödemesini taklit eden hesap: karşılığı olan USDC'yi cüzdana koyar.
const bank = Keypair.fromSecret(process.env.BANK_SECRET!);
const shopKeys: Record<string, string> = JSON.parse(process.env.SHOP_SECRETS!);

const config: Config = {
  contract: deployment.contract,
  token,
  tokenAddress: deployment.token,
  shops: deployment.shops.map((s: Config["shops"][number]) => ({ ...s, menu: MENUS[s.key] ?? [] })),
};

// Ücreti yalnızca bu işlemler için öderiz: kendi kontratımızdaki üç çağrı ve passkey cüzdanı açmak.
const SPONSORED = new Set(["register", "reserve", "donate"]);

function isSponsored(func: xdr.HostFunction): boolean {
  switch (func.switch().name) {
    case "hostFunctionTypeInvokeContract": {
      const call = func.invokeContract();
      return Address.fromScAddress(call.contractAddress()).toString() === config.contract
        && SPONSORED.has(call.functionName().toString());
    }
    case "hostFunctionTypeCreateContractV2": {
      const code = func.createContractV2().executable();
      return code.switch().name === "contractExecutableWasm"
        && Buffer.from(code.wasmHash()).toString("hex") === WALLET_WASM_HASH;
    }
    default:
      return false;
  }
}

const feed = createFeed(config.contract);
startExpiryWatch(config.contract, sponsor);
const balance = (who: string) => read<bigint>(deployment.token, "balance", arg.address(who));
const bankTransfer = token === "usdc" && process.env.ANCHOR_DOMAIN
  ? createBankTransfer(process.env.ANCHOR_DOMAIN, new Asset(...(deployment.asset.split(":") as [string, string])))
  : null;

function findShop(key: string) {
  const shop = config.shops.find((s) => s.key === key);
  if (!shop || !Object.hasOwn(shopKeys, key)) throw new Error("Dükkân bulunamadı.");
  return { shop, keypair: Keypair.fromSecret(shopKeys[key]) };
}
/** Anchor yalnızca TL'ye çevirir; Şili tarafında banka aktarımı yok. */
function bankFor(key: string) {
  const found = findShop(key);
  if (!bankTransfer || found.shop.city !== "istanbul") throw new Error("Bu dükkân için banka aktarımı yok.");
  return { ...found, bankTransfer };
}
const MAX_PAYMENT = 150_000_000n; // 15 USDC

const app = new Hono();
app.onError((e, c) => {
  console.error(e.message);
  return c.json({ error: friendlyError(e) }, 400);
});

app.get("/api/config", (c) => c.json(config));
app.get("/api/rates", async (c) => c.json(await getRates()));

app.get("/api/feed", async (c) => c.json(await feed()));

/** Demo: davet kodu olmayan ziyaretçiye (ör. jüri) kullanılmamış bir kod verir. */
const demoCode = createDemoCodes(config.contract, deployment.demoCodes ?? []);
app.post("/api/demo-code", async (c) => c.json({ code: await demoCode() }));

/** SİMÜLASYON: banka ödemesi yapılmış sayılır. Cüzdanda eksik olan kadar test parası gönderir. */
app.post("/api/simulate-payment", async (c) => {
  const body = await c.req.json<{ address: string; amount: string }>();
  if (!StrKey.isValidContract(body.address) || !/^\d{1,12}$/.test(body.amount)) throw new Error("Geçersiz istek.");
  const amount = BigInt(body.amount);
  if (amount <= 0n || amount > MAX_PAYMENT) throw new Error("Demo için tutar çok yüksek.");
  const [has, left] = await Promise.all([balance(body.address), balance(bank.publicKey())]);
  const missing = amount - has;
  if (missing <= 0n) return c.json({ hash: null });
  if (missing > left) throw new Error("Demo hesabındaki test parası bitti. Daha az öğün seçmeyi dene.");
  const func = callFunction(deployment.token, "transfer",
    arg.address(bank.publicKey()), arg.address(body.address), arg.amount(missing));
  return c.json({ hash: (await send(bank, func)).hash });
});

/** Kullanıcının tarayıcıda imzaladığı çağrıyı gönderir; ücreti sponsor hesap öder. */
app.post("/api/submit", async (c) => {
  const body = await c.req.json<{ func: string; auth: string[] }>();
  const func = xdr.HostFunction.fromXDR(body.func, "base64");
  const auth = body.auth.map((a) => xdr.SorobanAuthorizationEntry.fromXDR(a, "base64"));

  if (!isSponsored(func)) throw new Error("Desteklenmeyen işlem.");
  // Sponsor yalnızca ücret öder; onun imzası kullanıcı izni yerine geçemez.
  if (auth.length === 0 || auth.some((a) => a.credentials().switch().name === "sorobanCredentialsSourceAccount"))
    throw new Error("Kullanıcı imzası eksik.");

  return c.json(await send(sponsor, func, auth));
});

/** Kasa: QR'daki şifreyle öğünü öder. Demo dükkânlarının testnet anahtarları sunucudadır. */
app.post("/api/redeem", async (c) => {
  const { shop: key, qr } = await c.req.json<{ shop: string; qr: string }>();
  const { shop, keypair } = findShop(key);
  const parsed = parseQr(String(qr));
  if (!parsed) throw new Error("Bu bir Askıda QR kodu değil.");
  const func = callFunction(config.contract, "redeem",
    arg.address(shop.address), arg.id(parsed.id), arg.bytes(parsed.secret));
  return c.json(await send(keypair, func));
});

/** "Bankama aktar": kasadaki bütün parayı anchor üzerinden TL'ye çevirir. */
app.post("/api/withdraw", async (c) => {
  const { shop: key } = await c.req.json<{ shop: string }>();
  const { shop, keypair, bankTransfer } = bankFor(key);
  return c.json(await bankTransfer.withdraw(keypair, () => balance(shop.address)));
});
app.get("/api/withdrawals/:shop", async (c) => {
  const { keypair, bankTransfer } = bankFor(c.req.param("shop"));
  return c.json(await bankTransfer.history(keypair));
});

app.use("/*", serveStatic({ root: "./dist" }));

const port = Number(process.env.API_PORT ?? 8788);
serve({ fetch: app.fetch, port }, () => console.log(`Sunucu: http://localhost:${port} (${token})`));
