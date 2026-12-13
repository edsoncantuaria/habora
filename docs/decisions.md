# Decisions

- **Stack:** Vue 3 + Vite + TypeScript front, Hono + `node:sqlite` back, one Node process. The previous portfolio system used React; this one deliberately uses Vue.
- **Identity:** neutral enterprise surface (`#F7F8FA`/white, thin borders, Inter 13px, radius 5) with a thin crimson accent (`#9F1239`) only on the active tab filet, focus, links and status dots. Structure is a white topbar with horizontal tabs and a condo picker — different from the previous system's wide grouped sidebar — with list-plus-detail for condos and a bottom bar with "More" on mobile. The logo is three vertical bars of different heights in thin lines.
- **Ideal fraction** is stored in parts per million (100% = 1,000,000) so the split is integer-exact; the monthly budget is apportioned with largest-remainder distribution and normalized by the sum of registered fractions.
- **Late dues:** a single fine plus pro-rata monthly interest (monthly rate / 30 per day), both configurable per condo in basis points. The amount due is computed at read/charge time from the due date; partial receipts accumulate until the computed total is covered.
- **Payments:** Pix copy-and-paste is generated locally (EMV + CRC16); Stripe and Mercado Pago checkouts are created through their APIs with credentials from environment variables. Missing configuration fails with a clear error naming the variable. Webhooks verify signatures and are idempotent by event id.
- **Photos** are stored as data URLs (PNG/JPEG/WebP, capped) after client-side downscaling, matching the portfolio pattern for visual entities.
- **Dates** in the domain use America/Sao_Paulo for "today"; tests inject explicit dates into the pure domain functions.
