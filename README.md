# Habora

Condominiums in Habora: condos, units and residents with photos, monthly dues split by ideal fraction, charging in 1–12 installments (partial amounts allowed), delinquency with configurable fine and interest, assemblies with agenda, per-unit voting and minutes, maintenance tickets with photos, front-desk visitor and package logs, and monthly accounting.

A white context sidebar carries the selected condo with photo, the dues call to action, grouped navigation (Operations, Community, Finance) with queue counters and a today-exceptions widget: open tickets, overdue dues and the next assembly. The home opens on Today at the condo with only exceptions that need attention and actionable toasts.

![Habora landing](capturas/landing-1440.png)
![Today at the condo](capturas/inicio-1440.png)
![Charges and delinquency](capturas/cobrancas-1440.png)
![Charges on mobile](capturas/cobrancas-390.png)

## Features

- Register condos with a photo, due day, fine (%) and monthly interest (%); units with block and ideal fraction; residents (owners and tenants) with photo and contact.
- Enter the monthly budget and generate dues split by ideal fraction, cent by cent, with deterministic remainder distribution. Regenerating a period never duplicates a unit's dues.
- Charge any open dues in full or in part: Pix copy-and-paste (real EMV code with CRC), Stripe or Mercado Pago checkout in 1–12 installments, with signed, idempotent webhooks. Receipts received outside the system are recorded manually and settle the dues.
- Track delinquency per unit with fine and pro-rata interest applied automatically.
- Schedule assemblies with an agenda, open voting per unit (counted by units and by ideal fraction), and generate the minutes from the tally.
- Open maintenance tickets with photo, priority and status; log visitors in/out and packages received/delivered at the front desk.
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

## Verify

```bash
npm run check      # typecheck + lint + format check
npm test           # Vitest
npm run test:e2e   # Playwright, full condo flow
npm run screenshots
```

## Deploy

Run the built process behind any reverse proxy with the environment variables above and a persistent volume for `HABORA_DB`. Point the Stripe and Mercado Pago webhooks to `/api/webhooks/stripe` and `/api/webhooks/mercadopago` on the public `APP_URL`.
