import {
  body,
  deps,
  getCondo,
  optionalText,
  param,
  requireInt,
  requireText,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { PLANS, planById } from "./domain.js";
import { CHARGE_COLS, createCharge, type ChargeRow } from "./payments.js";
import {
  HttpError,
  id,
  isCompetence,
  isDate,
  nowIso,
  todaySP,
} from "./util.js";

function entryFields(input: Record<string, unknown>) {
  const entryDate = requireText(input.entryDate, "a data do lançamento", 10);
  if (!isDate(entryDate))
    throw new HttpError(400, "A data é no formato AAAA-MM-DD.");
  return {
    kind: input.kind === "income" ? "income" : "expense",
    category: optionalText(input.category, 80),
    description: requireText(input.description, "a descrição do lançamento"),
    amountCents: requireInt(
      input.amountCents,
      "o valor em centavos",
      1,
      1_000_000_000,
    ),
    entryDate,
  };
}

export function accountRoutes(app: App): void {
  app.get("/api/dashboard", (c: Ctx) => {
    const db = deps(c).db;
    const companyId = session(c).companyId;
    const count = (sql: string) =>
      db.get<{ n: number }>(sql, companyId)?.n ?? 0;
    const month = todaySP().slice(0, 7);
    const received =
      db.get<{ total: number }>(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM fee_payments
         WHERE company_id = ? AND substr(paid_at, 1, 7) = ?`,
        companyId,
        month,
      )?.total ?? 0;
    const expenses =
      db.get<{ total: number }>(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger
         WHERE company_id = ? AND kind = 'expense' AND substr(entry_date, 1, 7) = ?`,
        companyId,
        month,
      )?.total ?? 0;
    const openFees = db.get<{ total: number; n: number }>(
      `SELECT COALESCE(SUM(amount_cents - paid_cents), 0) AS total, COUNT(*) AS n
         FROM fees WHERE company_id = ? AND status = 'open'`,
      companyId,
    ) ?? { total: 0, n: 0 };
    // Por condomínio: cada aviso abre a lista de um condomínio por vez.
    const byCondo = (table: string, pending: string, ...params: string[]) =>
      db.all<{ condoId: string; condoName: string; count: number }>(
        `SELECT c.id AS condoId, c.name AS condoName, COUNT(*) AS count
         FROM ${table} t JOIN condos c ON c.id = t.condo_id
         WHERE t.company_id = ? AND ${pending}
         GROUP BY c.id ORDER BY count DESC, c.name`,
        companyId,
        ...params,
      );
    const total = (rows: { count: number }[]) =>
      rows.reduce((acc, row) => acc + row.count, 0);
    const overdueByCondo = byCondo(
      "fees",
      "t.status = 'open' AND t.due_date < ?",
      todaySP(),
    );
    const ticketsByCondo = byCondo(
      "tickets",
      "t.status NOT IN ('resolved', 'cancelled')",
    );
    const packagesByCondo = byCondo("packages", "t.delivered_at = ''");
    const visitorsByCondo = byCondo("visitors", "t.exited_at = ''");
    const nextAssembly = db.get(
      `SELECT a.id, a.title, a.held_on AS heldOn, c.id AS condoId,
       c.name AS condoName FROM assemblies a JOIN condos c ON c.id = a.condo_id
       WHERE a.company_id = ? AND a.status IN ('scheduled', 'open') AND a.held_on >= ?
       ORDER BY a.held_on LIMIT 1`,
      companyId,
      todaySP(),
    );
    return c.json({
      condos: count("SELECT COUNT(*) AS n FROM condos WHERE company_id = ?"),
      units: count("SELECT COUNT(*) AS n FROM units WHERE company_id = ?"),
      residents: count(
        "SELECT COUNT(*) AS n FROM residents WHERE company_id = ?",
      ),
      openFeesCents: openFees.total,
      openFeesCount: openFees.n,
      overdueCount: total(overdueByCondo),
      overdueByCondo,
      ticketsOpen: total(ticketsByCondo),
      ticketsByCondo,
      packagesWaiting: total(packagesByCondo),
      packagesByCondo,
      visitorsInside: total(visitorsByCondo),
      visitorsByCondo,
      month,
      monthReceivedCents: received,
      monthExpensesCents: expenses,
      nextAssembly: nextAssembly ?? null,
    });
  });

  app.get("/api/condos/:id/ledger", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const entries = deps(c).db.all(
      `SELECT id, kind, category, description, amount_cents AS amountCents,
       entry_date AS entryDate FROM ledger WHERE condo_id = ?
       ORDER BY entry_date DESC, created_at DESC LIMIT 400`,
      condo.id,
    );
    return c.json({ entries });
  });

  app.post("/api/condos/:id/ledger", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const f = entryFields(await body<Record<string, unknown>>(c));
    const entryId = id("led");
    deps(c).db.run(
      `INSERT INTO ledger (id, company_id, condo_id, kind, category, description,
       amount_cents, entry_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      entryId,
      session(c).companyId,
      condo.id,
      f.kind,
      f.category,
      f.description,
      f.amountCents,
      f.entryDate,
      nowIso(),
    );
    return c.json({ id: entryId }, 201);
  });

  app.put("/api/ledger/:id", async (c: Ctx) => {
    const entry = deps(c).db.get<{ id: string }>(
      "SELECT id FROM ledger WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    if (!entry) throw new HttpError(404, "Lançamento não encontrado.");
    const f = entryFields(await body<Record<string, unknown>>(c));
    deps(c).db.run(
      `UPDATE ledger SET kind = ?, category = ?, description = ?,
       amount_cents = ?, entry_date = ? WHERE id = ?`,
      f.kind,
      f.category,
      f.description,
      f.amountCents,
      f.entryDate,
      entry.id,
    );
    return c.json({ id: entry.id });
  });

  app.delete("/api/ledger/:id", (c: Ctx) => {
    deps(c).db.run(
      "DELETE FROM ledger WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    return c.json({ ok: true });
  });

  app.get("/api/condos/:id/report", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const month = c.req.query("month") ?? todaySP().slice(0, 7);
    if (!isCompetence(month))
      throw new HttpError(400, "O mês é no formato AAAA-MM.");
    const db = deps(c).db;
    const sum = (sql: string, ...params: string[]) =>
      db.get<{ total: number }>(sql, ...params)?.total ?? 0;
    const feesReceived = sum(
      `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM fee_payments
       WHERE condo_id = ? AND substr(paid_at, 1, 7) = ?`,
      condo.id,
      month,
    );
    const otherIncome = sum(
      `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger
       WHERE condo_id = ? AND kind = 'income' AND substr(entry_date, 1, 7) = ?`,
      condo.id,
      month,
    );
    const expenses = db.all<{ category: string; totalCents: number }>(
      `SELECT category, SUM(amount_cents) AS totalCents FROM ledger
       WHERE condo_id = ? AND kind = 'expense' AND substr(entry_date, 1, 7) = ?
       GROUP BY category ORDER BY totalCents DESC`,
      condo.id,
      month,
    );
    const expensesCents = expenses.reduce((acc, e) => acc + e.totalCents, 0);
    const incomeCents = feesReceived + otherIncome;
    const balanceBefore =
      sum(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM fee_payments
         WHERE condo_id = ? AND substr(paid_at, 1, 7) < ?`,
        condo.id,
        month,
      ) +
      sum(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger
         WHERE condo_id = ? AND kind = 'income' AND substr(entry_date, 1, 7) < ?`,
        condo.id,
        month,
      ) -
      sum(
        `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger
         WHERE condo_id = ? AND kind = 'expense' AND substr(entry_date, 1, 7) < ?`,
        condo.id,
        month,
      );
    const openFees = sum(
      `SELECT COALESCE(SUM(amount_cents - paid_cents), 0) AS total FROM fees
       WHERE condo_id = ? AND status = 'open'`,
      condo.id,
    );
    return c.json({
      month,
      feesReceivedCents: feesReceived,
      otherIncomeCents: otherIncome,
      incomeCents,
      expenses,
      expensesCents,
      monthBalanceCents: incomeCents - expensesCents,
      balanceBeforeCents: balanceBefore,
      balanceCents: balanceBefore + incomeCents - expensesCents,
      openFeesCents: openFees,
    });
  });

  app.get("/api/plan", (c: Ctx) => {
    const s = session(c);
    const db = deps(c).db;
    const usage = {
      condos:
        db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM condos WHERE company_id = ?",
          s.companyId,
        )?.n ?? 0,
      units:
        db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM units WHERE company_id = ?",
          s.companyId,
        )?.n ?? 0,
    };
    const charges = db.all<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE company_id = ? AND purpose = 'plan'
       ORDER BY created_at DESC LIMIT 20`,
      s.companyId,
    );
    return c.json({
      current: planById(s.plan),
      plans: PLANS,
      usage,
      charges,
      providers: {
        pix: Boolean(deps(c).paymentEnv.pixKey),
        stripe: Boolean(deps(c).paymentEnv.stripeKey),
        mercadopago: Boolean(deps(c).paymentEnv.mercadoPagoToken),
      },
    });
  });

  app.post("/api/plan/charge", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const plan = PLANS.find((p) => p.id === input.planId);
    if (!plan) throw new HttpError(400, "Escolha um plano válido.");
    const charge = await createCharge(
      deps(c).db,
      {
        companyId: session(c).companyId,
        companyName: session(c).companyName,
        purpose: "plan",
        refId: plan.id,
        title: `Habora ${plan.name} — mensalidade`,
        provider: requireText(input.provider, "o meio de cobrança", 30),
        amountCents: requireInt(
          input.amountCents,
          "o valor em centavos",
          100,
          plan.priceCents,
        ),
        installments: requireInt(input.installments ?? 1, "as parcelas", 1, 12),
        maxCents: plan.priceCents,
      },
      deps(c).paymentEnv,
      deps(c).fetchFn,
    );
    return c.json({ charge }, 201);
  });
}
