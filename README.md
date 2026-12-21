# Habora

Condominiums in Habora: condos, units and residents with photos, monthly dues split by ideal fraction, charging in 1–12 installments (partial amounts allowed), delinquency with configurable fine and interest, assemblies with agenda, per-unit voting and minutes, maintenance tickets with photos, front-desk visitor and package logs, and monthly accounting.

<p align="center"><img src="docs/assets/logo.svg" alt="Habora" height="64"></p>

The app is a two-column building index: a 68px night-blue rail with the condos (photo or initials, active in cobalt) and a 224px light context panel with the active condo, the dues call to action, grouped navigation (Operations, Community, Finance) with queue counters and the day's exceptions. On mobile the condo selector sits on top and a night-blue bottom bar carries navigation.

![Habora landing](capturas/landing-1440.png)
![Landing, act 3 stacked](capturas/landing-atos-1440.png)
![Today at the condo](capturas/inicio-1440.png)
![Charges and delinquency](capturas/cobrancas-1440.png)
![Condos, units and residents](capturas/condominios-1440.png)
![Sign in](capturas/login-1440.png)

Mobile (390): [landing](capturas/landing-390.png) · [landing act](capturas/landing-atos-390.png) · [home](capturas/inicio-390.png) · [charges](capturas/cobrancas-390.png) · [sign in](capturas/login-390.png)

## Features

- Register condos with a photo, due day, fine (%) and monthly interest (%); units with block and ideal fraction; residents (owners and tenants) with photo and contact.
- Enter the monthly budget and generate dues split by ideal fraction, cent by cent, with deterministic remainder distribution. Regenerating a period never duplicates a unit's dues.
- Charge any open dues in full or in part: Pix copy-and-paste (real EMV code with CRC), Stripe or Mercado Pago checkout in 1–12 installments, with signed, idempotent webhooks. Receipts received outside the system are recorded manually and settle the dues; every payment has a printable receipt.
- Track delinquency per unit with fine and pro-rata interest applied automatically.
- Schedule assemblies with an agenda, reschedule or cancel them before voting, open voting per unit (counted by units and by ideal fraction), and generate the minutes from the tally.
- Open maintenance tickets with photo, priority and status (resolve or cancel); log visitors in/out and packages received/delivered at the front desk.
- Monthly accounting: dues received, other income, expenses by category, month balance and accumulated balance.
- Plans with enforced limits (condos and units), charged the same way, partial amounts included.
- Interface in Portuguese, English and Spanish. Owned components only: no native dialogs, selects, calendars or file buttons.

## Stack

Vue 3 + Vite + TypeScript on the front, Hono + `node:sqlite` on the back, Vitest and Playwright for tests. One Node process serves the API and the built front-end.

## Run it

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Configuration comes from environment variables (see `.env.example`): `PORT`, `APP_URL`, `HABORA_DB`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) for password recovery, and payment providers (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Without SMTP or a provider, the affected action fails with a clear error naming the missing variable — nothing is simulated.

## Landing

A night-blue hero with a rotating word (fee, assembly, front desk), an interactive proof — a unit map that lights up as units pay, with the budget split by ideal fraction using the same `apportion` code as the server — four stacked acts that settle as they scroll (split, Pix billing, assembly, front desk and accounts), rolling counters and the plans. `prefers-reduced-motion` renders everything static.

## Verify

```bash
npm run check      # typecheck + lint + format check
npm test           # Vitest
npm run test:e2e   # Playwright: full flow, screens talking to each other, landing, mobile
npm run screenshots
```

## Deploy

Run the built process behind any reverse proxy with the environment variables above and a persistent volume for `HABORA_DB`. Point the Stripe and Mercado Pago webhooks to `/api/webhooks/stripe` and `/api/webhooks/mercadopago` on the public `APP_URL`.

## Ecosystem

Complete on its own. Declared integration is narrow on purpose: residents are
not sales leads, so no conversation-hub (Ostiva) integration is planned.
Charge events (`cobranca.criada`, `cobranca.paga`, `cobranca.vencida`) are the
real cross-product flow and belong on the signed webhook bus (Nuncia).
Today the product is connectable through its HTTP API and signed payment
webhooks; the sibling connector is not implemented yet and no screen depends
on it.
