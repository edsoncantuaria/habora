# Habora — refação 3/3 (20/12/2026)

Nome Habora mantido. Funcionalidades, regras e preços intactos; as únicas
mudanças de comportamento são as dores sistêmicas listadas em "Fechamento".

## Decisões

| Eixo | Antes | Agora |
|---|---|---|
| Layout | tabela do rateio ao lado do hero, sidebar branca | hero azul-noite com prova interativa (mapa de unidades + rateio) → 4 atos empilhados → contadores → planos |
| Tipografia | Inter | Sora (display 500/560) + Manrope (UI 450–600, tabular); Inter removida |
| Cor/campo | #F7F8FA/branco, CTA preto, filete carmim | tinta azul-noite #14202E; cobalto #3454D1 só na ação primária e no item ativo; campo #EEF2F7 / painel #E2E9F2 / branco; sem latão |
| Forma | raio 5–6, borda 1px | controles pill, cards 16–28, tile de unidade em arco, sem sombra (separação por valor), status por forma + cor |
| Navegação | sidebar branca única | índice do prédio: trilho 68px (condomínios com foto/iniciais, ativo cobalto) + painel 224px (condo ativo, CTA, grupos com contadores, exceções, conta/bandeiras); celular: seletor no topo + barra inferior azul-noite |
| Movimento | filete de aba | palavra rotativa, atos que assentam, contadores que rolam, unidades que acendem; `prefers-reduced-motion` estático |

Fingerprint registrado em `projeto.json` antes da implementação. Resultado do
gate (≥4/6) contra os comparáveis:

- Habora anterior: 6/6 diferem.
- Velmia (rail sálvia, Fraunces/Outfit, HeartPulse em disco) e Vekaro (barra grafite, Archivo/Plex, Gauge em placa): ≥5/6 — tipografia, cor, forma, logo, movimento e estrutura de navegação distintos.
- Mevra (bordô, fachada, elevador): 6/6. Alvra (petróleo, planta baixa, rail 76px): 5/6 — a navegação é a dimensão mais próxima (rail estreito escuro), mas aqui o rail é só troca de contexto e há painel de 224px com grupos. Morvia (índigo-noite + coral, porta): 5/6 — campo escuro azulado é a dimensão próxima.
- Não alterei `_padrao/fingerprints.md` (fora do repo). Linha sugerida: Habora | atos empilhados + prova de unidades / índice de prédio 2 colunas | Sora + Manrope | azul-noite #14202E + cobalto #3454D1 único | arco, pill, status por forma | trilho de condomínios 68px + painel 224px | palavra rotativa, ScrollStack, contadores, unidades acendendo.

## Referências (princípio, não visual)

- Refero Styles "Mercury / alpine banking at blue hour": disciplina monocromática, UMA cor cromática na ação, peso intermediário, pill, valor em vez de sombra. Traduzido para claro azulado, sem dark total e sem a marca.
- React Bits (ScrollStack, Counter, RotatingText): comportamento reescrito do zero em `web/src/landing/` (sticky + escala por progresso, rAF, IntersectionObserver); nenhum código copiado.
- Scrolltide "Glacier": movimento lento e com peso (700–900 ms, easing `cubic-bezier(.2,.7,.2,1)`), sem comprar nem copiar pago.
- Navbar Gallery Mora + tipo sidebar: validação de que índice em duas colunas (trilho + painel) difere de rail único e de barra.
- Landingfolio Real Estate: prova do produto como peça central e um campo de entrada.
- CTA Gallery Form: CTA com campo ("Começar pelo condomínio"); o nome digitado abre o cadastro do condomínio preenchido após criar a conta.

## Ícone

KeyRound (lucide-vue-next) em arco azul-noite: topo com raio cheio (largura/2),
base com 6px, ícone branco (claro) ou cobalto claro #B9C9FF (trilho/hero).
`web/src/components/Logo.vue`, `web/public/favicon.svg`, `docs/assets/logo.svg`
(README). Landing, sistema, login e README usam o mesmo desenho.

## Fechamento sistêmico — dores achadas e corrigidas

1. Assembleia só tinha agendada/aberta/encerrada → `PUT /api/assemblies/:id` (remarcar, só agendada) e status `cancelled` (não cancela com votação aberta; encerrada/cancelada não mudam de status; cancelada não gera ata). Dashboard "próxima assembleia" ignora cancelada.
2. Ocorrência não podia ser cancelada → status `cancelled`, fora do contador de abertas; reabrir permitido.
3. Recebimento não tinha recibo → `GET /api/payments/:id/receipt` (isolado por conta) + modal imprimível no histórico da taxa.
4. Contadores da sidebar só atualizavam ao trocar de tela → toda gravação bem-sucedida dispara `habora:changed` e o menu recarrega (250 ms de debounce).
5. Contador da prova da landing mostrava R$ 0,00 com movimento reduzido → corrigido em `Counter.vue` (achado pelo e2e).
6. Mobile 390: seletor de condomínio no topo, sem rolagem horizontal.

Exportação/backup: não existe no produto; o banco é um arquivo SQLite (`HABORA_DB`), backup = copiar o arquivo com o processo parado ou via `sqlite3 .backup`. Não implementei exportação (fora de escopo, sem dor reproduzida).

## Checklist sistêmico (evidência)

| Item | Onde |
|---|---|
| condomínio + unidade + morador com foto aparecem em taxa, ocorrência, portaria, assembleia | `test/integracao.test.ts` (1º teste) e `e2e/conversa-telas.spec.ts` |
| gerar taxa 60/40, cobrar parcial Pix, recebimento manual parcial, recibo, inadimplência | `e2e/conversa-telas.spec.ts`; `test/integracao.test.ts` (2º) com multa/juros reais |
| ocorrência criar → cancelar, contador do menu | e2e + `integracao` (3º) |
| portaria entrada/saída/entrega | `e2e/habora.spec.ts`, e2e novo (encomenda → entregar) |
| assembleia criar → votar → ata; remarcar; cancelar | `habora.spec.ts` (voto/ata), `conversa-telas` (remarcar/cancelar), `integracao` (3º) |
| prestação reflete recebimento e despesa | e2e (Contas mostra R$ 1.000,00) e `integracao` (2º, saldo R$ 150,00) |
| sair/entrar persiste; recarregar mantém condomínio | e2e novo (reload + sair) |
| isolamento entre contas | `integracao` (4º): recibo, taxas e assembleia de outra conta → 404 |
| mobile 390 | e2e "celular 390" (condo, unidade, taxa, ocorrência, sem overflow) |
| erro recupera sem perder digitado | e2e: unidade duplicada → toast, modal aberto, campos preservados |
| zero UI nativa | e2e `larguras sem rolagem… sem UI nativa` (sem `select`), modais próprios para cancelar |
| landing: reduced-motion, prova do rateio, 3 idiomas | `e2e/landing.spec.ts` |

Nenhum teste existente foi afrouxado. O e2e antigo só trocou o nome do botão
da landing ("Abrir administradora" → "Começar pelo condomínio"). Os helpers de
`test/habora.test.ts` foram movidos para `test/helpers.ts` sem alteração.

## Evidências de QA

- `npm run check`: tsc, vue-tsc, eslint e prettier limpos.
- `npm test`: 22 testes (18 anteriores + 4 de integração).
- `npm run test:e2e`: 8 testes passando (build real, Chromium).
- Capturas regeneradas por `npm run screenshots` (`scripts/screenshots.mjs`, seed pela API) e abertas uma a uma: landing 1440/390, atos 1440/390, login 1440/390, início, condomínios, cobranças, assembleias, ocorrências, contas.
- Builds Android: nenhum. Playwright e build rodaram em cgroup de 2 GB.
- Não verificado: leitura do recibo em impressora real (só o CSS `@media print`), contraste medido por ferramenta (olhado nas capturas), deploy.

## Arquivos

Novos: `web/src/shell.css`, `landing.css`, `auth.css`, `landing/{Acts,Counter,HeroProof,RotatingText}.vue`,
`components/{AccountMenu,ReceiptModal}.vue`, `web/public/favicon.svg`, `docs/assets/logo.svg`,
`test/{helpers,integracao.test}.ts`, `e2e/{conversa-telas,landing}.spec.ts`, `capturas/*` novas.
Alterados: `App.vue`, `Auth.vue`, `Landing.vue`, `Logo.vue`, `styles.css`, `main.ts`, `api.ts`, `ui.ts`, painéis
(Assemblies, Tickets, Fees, Condos), i18n pt/en/es, `src/routes-{community,fees,accounts}.ts`, READMEs, CHANGELOG, `projeto.json`, `package.json` (Inter → Sora + Manrope).
Sem push, sem deploy, sem dependência além das duas fontes.


## Auditoria de design 21/12/2026

Ajustes pontuais; identidade (trilho azul-noite 68px + painel 224px, cobalto, pill, landing de atos) intacta.

**Achados e remoções**

- Contadores na navegação (Cobranças, Ocorrências, Portaria) e números no widget "Exceções de hoje": removidos (`.nav-count`, `counter()`). O widget mantém ponto de exceção + rótulo clicável, sem número; os números seguem no Dashboard e nas telas do domínio. Sem badge substituto nos itens.
- `title=` HTML em botões (condomínio no trilho, ir para condomínios, seletor de idioma e opções, chip de fração em Condos): trocado pelo tooltip próprio `v-tip`. `Tickets`/`Assemblies`/demais `:title` restantes são prop de `Modal` (fora do escopo). Nenhum `title` de atributo HTML sobra em `web/src`.

**Painel recolhível (o domínio ganha)**

- Toggle no cabeçalho do painel (`ChevronsLeft`, lucide já usado), `aria-expanded`, `aria-controls`, `aria-label` i18n (`sidePanelToggle`, 3 idiomas), foco visível. Estado em `localStorage` (`habora-side-collapsed`), restaurado ao recarregar.
- Recolhido (64px): marca some, condomínio vira só a foto, CTA "Ver taxas do mês" some (justificativa: o item Cobranças fica um clique abaixo e o CTA é redundante com ele; ícone solto sem texto seria um segundo caminho ambíguo), grupos viram filetes, itens viram ícone com tooltip próprio + `aria-label`, widget vira pontos clicáveis com tooltip, idioma vira bandeira e conta vira ícone `…`. Menus de idioma e conta abrem para fora do painel (a rolagem ficou só no miolo `.side-scroll`; o rodapé fica fixo).
- Expandido volta ao layout anterior. Celular (≤720px) intocado (`.panel-side` continua oculto, barra inferior e folha iguais).
- Ganho: coluna de conteúdo +160px (1440: 1148 → 1308; 1024: 732 → 892); `.page` passa de 1180 para 1340px de teto só no estado recolhido. e2e mede +100px em 1440 e +120px em 1024 e confirma ausência de rolagem horizontal.

**Inventário de controles (todos próprios)**

Presentes: input texto/e-mail/senha, textarea, `.btn` (primary/ghost/link/small), `.icon-btn`, Picker (combobox), LanguagePicker, RowMenu, AccountMenu, Modal, toast (com ação), abas do detalhe (`.tab`), chips de exceção, votos, PhotoField (input file escondido atrás de botão), tooltip (novo).
Ausentes no produto, não inventados: checkbox, radio, switch, `<select>` nativo, date/time nativos (datas e competência são campo de texto com máscara), calendário.
Estados completos adicionados em `controls.css`: hover/foco/active/desabilitado nos botões e ícones, campos (hover, foco, disabled, readonly, `aria-invalid` + `:user-invalid`, `.field-error`), Picker (hover, aberto, inválido), foco interno em menus/listas, toast. Trava de envio duplo (`guarded()` em `guard.ts`) nos 11 formulários de modal; ChargeModal e Auth já tinham `busy`. `PhotoField`: formato inválido agora é erro inline (`aria-invalid` + `.field-error`, chave `photoFormat` nos 3 idiomas) e não só toast.
Decoração nativa: `appearance: none`, cancelar do search e reveal/clear do Edge escondidos, autofill sem pintura do navegador, placeholder da casa, rolagem fina no painel, listas e tabelas.
Pendência conhecida: `required` nativo ainda dispara o balão de validação do navegador nos modais; trocar exige `novalidate` + validação própria por formulário (fora do escopo cirúrgico). Modal ainda sem armadilha de foco/Esc (pré-existente).

**Animação nova (uma): recolher/expandir do painel**

- Rótulos desvanecem e deslizam (`opacity` + `translateX(-6px)`, 160–240ms, easing `cubic-bezier(.2,.7,.2,1)`), ícones assentam em sequência curta (`icon-settle`, 320ms, 18ms de atraso entre itens, só ao alternar), chevron gira 180° (240ms). Rótulos reaparecem com escalonamento de 10ms por item; ao recolher, sem atraso, para não atrasar a resposta ao clique.
- Exceção registrada ao só-transform/opacity: a largura da coluna do grid (`grid-template-columns`, 240ms) e `max-width` dos rótulos transicionam, porque é o próprio layout mudando.
- `prefers-reduced-motion`: a regra global já zera `transition`/`animation`, a troca é instantânea.
- Referência de padrão (extraído, sem copiar código nem interface): sidebar colapsável com rótulo que some e tooltip no ícone, como catalogado em transitions.dev e detail.design. Não repete atos empilhados, contadores nem palavra rotativa do Habora, nem o indicador deslizante do Velmia ou o carimbo de status do Vekaro.
