# Habora

Condomínios na Habora: condomínios, unidades e moradores com foto, taxa condominial com rateio por fração ideal, cobrança de 1 a 12 vezes (com pagamento parcial), inadimplência com multa e juros configuráveis, assembleias com pauta, votação por unidade e ata, ocorrências com foto, portaria com visitantes e encomendas e prestação de contas mensal.

Sidebar branca de contexto do condomínio selecionado, com foto, ação de taxas, navegação agrupada (Operação, Comunidade, Financeiro) com contadores de fila e widget de exceções do dia: ocorrências abertas, taxas vencidas e próxima assembleia. A tela inicial abre em Hoje no condomínio, só com exceções que pedem atenção e toasts acionáveis.

![Landing da Habora](capturas/landing-1440.png)
![Hoje no condomínio](capturas/inicio-1440.png)
![Cobranças e inadimplência](capturas/cobrancas-1440.png)
![Cobranças no celular](capturas/cobrancas-390.png)

## Funcionalidades

- Condomínios com foto, dia de vencimento, multa (%) e juros ao mês (%); unidades com bloco e fração ideal; moradores (proprietários e inquilinos) com foto e contato.
- Orçamento do mês e taxas rateadas pela fração ideal, centavo a centavo, com resto distribuído de forma determinística. Gerar de novo a mesma competência nunca duplica a taxa da unidade.
- Cobrança de qualquer taxa em aberto, inteira ou em parte: Pix copia-e-cola (código EMV real com CRC), checkout Stripe ou Mercado Pago de 1 a 12 vezes, com webhooks assinados e idempotentes. Recebimento fora do sistema é registrado na mão e a taxa quita.
- Inadimplência por unidade, com multa e juros pro-rata aplicados automaticamente.
- Assembleias com pauta, votação por unidade (contada por unidades e por fração ideal) e ata gerada a partir do resultado.
- Ocorrências com foto, prioridade e status; visitantes entrando e saindo e encomendas recebidas e entregues na portaria.
- Prestação de contas mensal: taxas recebidas, outras receitas, despesas por categoria, saldo do mês e saldo acumulado.
- Planos com limite aplicado (condomínios e unidades), cobrados do mesmo jeito, com parcial.
- Interface em português, inglês e espanhol. Só componentes próprios: nada de diálogo, seletor, calendário ou botão de arquivo nativos.

## Stack

Vue 3 + Vite + TypeScript na frente, Hono + `node:sqlite` atrás, Vitest e Playwright nos testes. Um processo Node serve a API e o front compilado.

## Rodar

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

A configuração vem de variáveis de ambiente (ver `.env.example`): `PORT`, `APP_URL`, `HABORA_DB`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperação de senha e provedores de pagamento (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sem SMTP ou sem provedor, a ação afetada falha com erro claro nomeando a variável que falta — nada é simulado.

## Conferir

```bash
npm run check      # tipos + lint + formato
npm test           # Vitest
npm run test:e2e   # Playwright, fluxo completo do condomínio
npm run screenshots
```

## Publicar

Rodo o processo compilado atrás de qualquer proxy reverso, com as variáveis acima e volume persistente para o `HABORA_DB`. Aponto os webhooks da Stripe e do Mercado Pago para `/api/webhooks/stripe` e `/api/webhooks/mercadopago` no `APP_URL` público.
