# Askıda / Pendiente

**Leave a meal on the hook in one part of the world, and someone in another picks their own lunch at a neighbourhood shop.**

Askıda joins two traditions that grew up on opposite sides of the planet: Türkiye's *askıda ekmek* ("bread on the hook") and Latin America's *café pendiente*. You pay for one extra, and a stranger gets it later. We made it work across borders, on Stellar.

> 🇹🇷 Dünyanın bir yerinden askıya bir öğün bırak, başka bir yerinde biri mahallesindeki esnaftan kendi seçtiği yemeği alsın.
>
> 🇨🇱 Deja una comida pendiente en un lugar del mundo, y alguien en otro elige su almuerzo en un local de su barrio.

Built for the *Build Your Bridge* hackathon, Payments & Remittances. Everything runs on **Stellar testnet**; no real money moves.

**[▶ Watch the demo video](https://www.youtube.com/watch?v=hfV_b0YLw-U)** (under two minutes, with subtitles)

[![Tests](https://github.com/barisyzici/pendiente/actions/workflows/test.yml/badge.svg)](https://github.com/barisyzici/pendiente/actions/workflows/test.yml)

## Try it in three minutes

**https://askida-pendiente.onrender.com** (free hosting; the first visit can take about a minute to wake up). One device with a fingerprint, Face ID or screen lock is enough. The interface is in English, Spanish and Turkish.

1. **Leave a meal.** Choose a city and the number of meals. You are not charged.
2. **Pick a meal.** Tap **Give me a demo code**, register, and choose a shop and a dish.
3. Under your QR code, tap **Go to the till with this code** and take the payment as the shop would. With a second device you can scan the code instead.
4. At an Istanbul shop, tap **Send to my bank**.

![The home page, with meals hanging on a rail](docs/home.png)

| Leave a meal | Pick a meal | Show the code | Shop's till |
|---|---|---|---|
| ![Choosing a city and the number of meals](docs/give.png) | ![Shops and dishes priced in lira](docs/take.png) | ![QR code with a countdown](docs/qr.png) | ![Daily total, QR scan and cash in the till](docs/till.png) |

## The problem

- **Giving across borders is opaque.** Money passes through intermediaries, and the donor rarely learns whether anyone ate.
- **Receiving help often means giving up choice.** People get a parcel or a fixed menu, and they have to explain themselves.
- **Small shops wait for their money**, so they avoid voucher schemes.

Askıda sends the money to the shop and leaves the choice to the person eating.

## How it works

1. **Leave.** A donor picks a city, or "wherever it is needed most", and sees the price in pesos or lira. The donation waits in the contract as USDC.
2. **Pick.** Someone with an invite code from a local association or student club registers once with a passkey. They browse shops and choose a dish.
3. **Show.** They get a QR code valid for 30 minutes. The money for that meal is set aside at that moment.
4. **Get paid.** The shop scans the code, and the USDC arrives in the same transaction. The till shows "180 TL received", never "USDC".
5. **Cash out.** At the end of the day, the shop taps **Send to my bank** and an anchor converts the total to lira.

The donor then sees how many meals have been picked up in that city since they gave. Anyone who was on the receiving end can leave a meal too, with the same wallet.

## Stellar tools used

| Tool | What it does here |
|---|---|
| **Soroban** | One Rust contract holds the pool and enforces every rule ([lib.rs](contracts/askida/src/lib.rs)) |
| **USDC via Stellar Asset Contract** | The money in the pool. One pool serves both countries and does not lose value like a local currency while it waits |
| **Passkey Kit / Smart Wallets** | Donors and diners have a smart wallet opened with a fingerprint, Face ID or screen lock. There is no seed phrase ([wallet.ts](src/wallet.ts)) |
| **Reflector** | Live USD/TRY and USD/CLP rates for all local prices ([rates.ts](server/rates.ts)) |
| **TR Mock Anchor** | USDC → TRY for shops through SEP-1, SEP-10, SEP-12 and SEP-6 ([bank.ts](server/bank.ts)) |
| **Fee sponsorship** | Our server pays the network fees, so nobody needs XLM. It cannot sign for a user ([server/index.ts](server/index.ts)) |

**About Reflector:** its testnet contract has no TRY or CLP feed, but its mainnet contract has both. The server therefore reads the mainnet contract by simulation, without sending a transaction, and falls back to a fixed rate if it is unreachable. The footer of the app says which one is in use.

## What is real and what is simulated

| Part | Status |
|---|---|
| Donation, reservation and payment to the shop in USDC | **Real** testnet transactions |
| Passkey wallets and their signatures | **Real**, verified on chain |
| Exchange rates | **Real**, from Reflector |
| USDC sent from the shop to the anchor | **Real** testnet transaction |
| Donor's bank payment in pesos or lira | *Simulated*: a demo account funds the wallet with test USDC |
| The anchor's bank, identity check and lira transfer | *Simulated* by TR Mock Anchor, which we run ourselves |
| Cashing out in Chilean pesos | *Not built yet* |
| Shops, menus and prices | *Sample data*; the server holds the demo shops' testnet keys |
| Invite codes from an association | *Demo shortcut*: the app hands out testnet codes so that anyone can try it |

## See it on chain

- Contract: [`CCYITOLN…HC76HH`](https://stellar.expert/explorer/testnet/contract/CCYITOLNR3A5J6F32ETJ267QT5GPCX4RM6MHKDSWEFU5D2WQQ6HC76HH)
- [A donation of two meals](https://stellar.expert/explorer/testnet/tx/f31d229e3aaa006805b2a0f3cfc8dcf1ce572d3b68be5c5fd693b1528c705ba7)
- [A shop being paid for a 180 TL lunch](https://stellar.expert/explorer/testnet/tx/cbab62538ab8cc1288ebfedbf0c7f9a7d5e785e88328f1a7c48546a9860acc2b)
- [The same shop cashing out through the anchor](https://stellar.expert/explorer/testnet/tx/3c58f269643d52add0a702e456bb4b12f7a9412752cd56ecaad96838d8302592)

## Rules the contract enforces

- An invite code works once. Only its hash is stored.
- One meal per person per day, up to a price cap for each city.
- A reservation sets the money aside. If it expires, the money returns to the pool and the person can choose again.
- Only the chosen shop can redeem a voucher, once, with the secret inside the QR code. A shop cannot collect for someone who never came.
- A partner organisation approves shops and can pause them. Each shop has a daily limit.

The main risk is a shop and a code holder agreeing on a fake sale. Approval, daily limits and pausing contain that risk; they do not remove it.

## Privacy

Stellar is public and permanent, so the contract never receives a name, a phone number or a reason. Public events carry only a city and an amount, with the time of the transaction. A wallet address and the shops it used are visible on chain, but nothing there links them to a person. The partner organisation that hands out codes knows its own members, as it does today.

## Run it

You need [Node](https://nodejs.org) 22.18+, [Rust](https://rustup.rs) with the `wasm32v1-none` target, and [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30+.

**1. Install and test**

```bash
git clone https://github.com/barisyzici/pendiente
cd pendiente
npm install
cargo test
```

**2. Deploy your own copy to testnet.** This creates the demo accounts and registers four sample shops. The last line printed is a donor address: fund it at [faucet.circle.com](https://faucet.circle.com), choosing *Stellar Testnet*.

```bash
stellar contract build
node scripts/deploy.mjs target/wasm32v1-none/release/askida.wasm
```

**3. Add the anchor** (optional; without it only the bank transfer is unavailable)

```bash
git clone https://github.com/kaankacar/tr-mock-anchor .anchor
npm ci --prefix .anchor --ignore-scripts
```

**4. Configure and start**

```bash
npm run setup:env
npm run invite
npm run dev
```

`npm run invite` prints an invite code. Open http://localhost:5173. If you added the anchor, start it in a second terminal with `npm run anchor`.

Then follow the steps in [Try it in three minutes](#try-it-in-three-minutes), using that code.

### Put it online

The [Dockerfile](Dockerfile) packs the app and the anchor into one container, and only the app is reachable from outside. [render.yaml](render.yaml) describes the service for [Render](https://render.com): create a Blueprint from the repository and paste `SPONSOR_SECRET`, `BANK_SECRET` and `SHOP_SECRETS` from your `.env` when asked. The anchor's transfer history is kept inside the container and resets when it restarts; everything else lives on chain.

## Project layout

```
contracts/askida   Soroban contract and its tests
shared/            contract calls and money maths used by both browser and server
server/            fee sponsor, rates, live feed, demo till, bank transfer
src/               React app: Home, Give, Take, Kasa (till); texts in i18n.ts and es.ts
scripts/           deploy, invite codes, testnet checks
deploy/            starts the app and the anchor together when hosted
```

## How it differs from similar projects

| Project | What it does | Askıda |
|---|---|---|
| Askıda Ne Var | Suspended meals for students within Türkiye | Crosses borders, in both directions |
| Kepter | Gift cards for small shops, sent to a person you choose | A shared pool for someone you will never meet |
| Reliefrails | Disaster relief vouchers redeemed at shops | For ordinary days, and the person picks the dish |
| Servido | Rounds up a restaurant bill for charity | The money becomes a specific meal at a specific shop |

**Why a blockchain?** The donation does not sit in an intermediary's account while it crosses a border, the shop is paid at once, and anyone can check every meal that left the pool.

## Known limits

- A "day" follows UTC, so the daily meal renews at 03:00 in Istanbul and 21:00 in Santiago (summer time).
- The demo till has no login; anyone can open it and choose a shop. Payment still needs the code from the QR.
- Passkeys belong to one web address. Moving the app to another domain means registering again.
- The contract has not been audited.

## Roadmap

- Printed QR cards for people without a phone
- A Chilean anchor, so shops in Santiago can cash out in pesos
- Passkey login for shops
- A pilot with a real association and a few shops in one neighbourhood

Collecting public donations may require a permit, for example in Türkiye. A real launch would run with an association that already holds one.
