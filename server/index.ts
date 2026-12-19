// Küçük sunucu: işlem ücretlerini öder, demo dükkânları adına kasada imzalar, kuru getirir.
import { readFileSync } from "node:fs";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Address, Keypair, xdr } from "@stellar/stellar-sdk";
import { Hono } from "hono";
import { WALLET_WASM_HASH, arg, callFunction, friendlyError, parseQr, send } from "../shared/askida.ts";
import type { Config } from "../shared/askida.ts";
import { MENUS } from "./menus.ts";
import { getRates } from "./rates.ts";

const token = process.env.DEPLOYMENT === "xlm" ? "xlm" : "usdc";
const deployment = JSON.parse(readFileSync(`deployments/testnet-${token}.json`, "utf8"));
const sponsor = Keypair.fromSecret(process.env.SPONSOR_SECRET!);
const shopKeys: Record<string, string> = JSON.parse(process.env.SHOP_SECRETS!);

const config: Config = {
  contract: deployment.contract,
  token,
  shops: deployment.shops.map((s: Config["shops"][number]) => ({ ...s, menu: MENUS[s.key] ?? [] })),
};

// Ücreti yalnızca bu işlemler için öderiz: kendi kontratımızdaki iki çağrı ve passkey cüzdanı açmak.
const SPONSORED = new Set(["register", "reserve"]);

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

const app = new Hono();
app.onError((e, c) => {
  console.error(e.message);
  return c.json({ error: friendlyError(e) }, 400);
});

app.get("/api/config", (c) => c.json(config));
app.get("/api/rates", async (c) => c.json(await getRates()));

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
  const shop = config.shops.find((s) => s.key === key);
  if (!shop || !Object.hasOwn(shopKeys, key)) throw new Error("Dükkân bulunamadı.");
  const parsed = parseQr(String(qr));
  if (!parsed) throw new Error("Bu bir Askıda QR kodu değil.");
  const func = callFunction(config.contract, "redeem",
    arg.address(shop.address), arg.id(parsed.id), arg.bytes(parsed.secret));
  return c.json(await send(Keypair.fromSecret(shopKeys[key]), func));
});

app.use("/*", serveStatic({ root: "./dist" }));

const port = Number(process.env.API_PORT ?? 8788);
serve({ fetch: app.fetch, port }, () => console.log(`Sunucu: http://localhost:${port} (${token})`));
