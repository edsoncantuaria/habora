# Habora

Condomínios na Habora: condomínios, unidades e moradores com foto, taxa condominial com rateio por fração ideal, cobrança de 1 a 12 vezes (com pagamento parcial), inadimplência com multa e juros configuráveis, assembleias com pauta, votação por unidade e ata, ocorrências com foto, portaria com visitantes e encomendas e prestação de contas mensal.

<p align="center"><img src="docs/assets/logo.svg" alt="Habora" height="64"></p>

O app é um índice do prédio em duas colunas: trilho azul-noite de 68px com os condomínios (foto ou iniciais, ativo em cobalto) e painel claro de 224px com o condomínio ativo, a ação de taxas, navegação agrupada (Operação, Comunidade, Financeiro) com contadores de fila e as exceções do dia. No celular, o seletor de condomínio fica no topo e uma barra inferior azul-noite leva a navegação.

![Landing da Habora](capturas/landing-1440.png)
![Landing, ato 3 empilhado](capturas/landing-atos-1440.png)
![Hoje no condomínio](capturas/inicio-1440.png)
![Cobranças e inadimplência](capturas/cobrancas-1440.png)
![Condomínios, unidades e moradores](capturas/condominios-1440.png)
![Entrar](capturas/login-1440.png)

Celular (390): [landing](capturas/landing-390.png) · [ato da landing](capturas/landing-atos-390.png) · [início](capturas/inicio-390.png) · [cobranças](capturas/cobrancas-390.png) · [entrar](capturas/login-390.png)

## Funcionalidades

- Condomínios com foto, dia de vencimento, multa (%) e juros ao mês (%); unidades com bloco e fração ideal; moradores (proprietários e inquilinos) com foto e contato.
- Orçamento do mês e taxas rateadas pela fração ideal, centavo a centavo, com resto distribuído de forma determinística. Gerar de novo a mesma competência nunca duplica a taxa da unidade.
- Cobrança de qualquer taxa em aberto, inteira ou em parte: Pix copia-e-cola (código EMV real com CRC), checkout Stripe ou Mercado Pago de 1 a 12 vezes, com webhooks assinados e idempotentes. Recebimento fora do sistema é registrado na mão e a taxa quita; todo recebimento tem recibo imprimível.
- Inadimplência por unidade, com multa e juros pro-rata aplicados automaticamente.
- Assembleias com pauta, remarcação e cancelamento antes da votação, votação por unidade (contada por unidades e por fração ideal) e ata gerada a partir do resultado.
- Ocorrências com foto, prioridade e status (resolver ou cancelar); visitantes entrando e saindo e encomendas recebidas e entregues na portaria.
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

## Landing

Hero azul-noite com palavra rotativa (taxa, assembleia, portaria), prova interativa — mapa de unidades que acende conforme pagam, com o orçamento rateado pela fração ideal usando o mesmo `apportion` do servidor —, quatro atos empilhados que assentam na rolagem (rateio, cobrança Pix, assembleia, portaria e contas), contadores que rolam e os planos. `prefers-reduced-motion` entrega tudo estático.

## Conferir

```bash
npm run check      # tipos + lint + formato
npm test           # Vitest
npm run test:e2e   # Playwright: fluxo completo, telas conversando, landing e celular
npm run screenshots
```

## Publicar

Rodo o processo compilado atrás de qualquer proxy reverso, com as variáveis acima e volume persistente para o `HABORA_DB`. Aponto os webhooks da Stripe e do Mercado Pago para `/api/webhooks/stripe` e `/api/webhooks/mercadopago` no `APP_URL` público.
