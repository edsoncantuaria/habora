# Changelog

## Unreleased

- Visual antigo restaurado sob o nome Habora: landing bordô com fachada de janelas que acendem, elevador de andares e planos em linhas; sistema com barra superior bordô, faixa de abas, página em creme, Plus Jakarta Sans, raio de 5px e botão primário âmbar. Todas as melhorias de UX e funcionalidades seguem ativas.
- Regra D: modal com cabeçalho e rodapé fixos, só o corpo rola e o fundo fica travado; menu "Mais" do celular com rolagem própria.
- Regra E: auditoria dos links públicos; somente a troca de senha sai por link, com token aleatório em hash, validade de 1h, uso único e agora limite de tentativas. Recibo, CSV, Pix e checkouts continuam restritos à sessão ou nos provedores, sem portal público de morador.

- Menus and selects open inside the visible area (no more clipping in tables or behind the mobile bar); Escape closes only the top layer; modals trap and restore focus.
- Empty selects offer a direct "new unit" action on top of the current form and select the created item.
- Tabs for dues/delinquency, visitors/packages, monthly report/entries and plan/company; unit history; search, status filters, CSV export and printable minutes and monthly report.
- Edit tickets, ledger entries and the agenda of scheduled assemblies; confirmations for every destructive or irreversible action.
- Masks and validation for phone, CPF/CNPJ, money, rates and dates.
- Loading, error and retry states; network failures no longer sign the user out; stale responses from a previous condo or month are discarded.
- Home and side panel notices (overdue dues, open tickets, waiting packages, visitors inside) are listed per condo and open exactly what they count; the next assembly opens its condo; the gate header button registers what the active tab shows; phones are masked everywhere.
- Fixes: removing a photo now removes it; units whose dues were all cancelled can be deleted; impossible dates are rejected.

## 1.2.0 — 2026-12-20

- New identity: night-blue ink with cobalt only on the primary action, Sora + Manrope, pill controls, separation by value without shadows, status by shape and color.
- App navigation as a building index: 68px condo rail plus 224px context panel; mobile condo selector on top and night-blue bottom bar.
- New KeyRound arch logo and favicon.
- New landing: rotating hero word, interactive unit map with real fee split, four stacked acts, rolling counters; static under reduced motion. The hero field carries the condo name into sign-up.
- New sign-in/sign-up screen.
- Assemblies can be rescheduled and cancelled; tickets can be cancelled; every payment has a printable receipt (`GET /api/payments/:id/receipt`).
- Menu counters refresh after any write.
- Integration and e2e coverage for screens talking to each other.

## 1.1.0 — 2026-12-20

- Renamed to Habora; white condo-context sidebar with grouped navigation, queue counters and today-exceptions widget.
- Sober landing with the dues split table as proof; Inter type and Lucide icons throughout.

## 1.0.0 — 2026-12-13

- Condominium management: condos, units and residents with photos.
- Monthly dues split by ideal fraction, delinquency with configurable fine and interest.
- Charging by Pix copy-and-paste, Stripe and Mercado Pago in 1–12 installments with partial amounts and signed webhooks; manual receipts.
- Assemblies with agenda, per-unit voting weighted by ideal fraction and generated minutes.
- Maintenance tickets with photos, front-desk visitor and package logs.
- Monthly accounting with income, expenses by category and accumulated balance.
- Plans with enforced condo/unit limits; interface in pt-BR, English and Spanish.
