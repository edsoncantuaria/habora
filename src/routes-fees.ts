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
import { apportion, dueBreakdown, dueDateFor } from "./domain.js";
import {
  CHARGE_COLS,
  applyFeePayment,
  createCharge,
  type ChargeRow,
} from "./payments.js";
import { HttpError, id, isCompetence, nowIso, todaySP } from "./util.js";

interface FeeRow {
  id: string;
  condoId: string;
  unitId: string;
  unitLabel: string;
  block: string;
  competence: string;
  amountCents: number;
  dueDate: string;
  status: string;
  paidCents: number;
  paidAt: string;
}
const FEE_SELECT = `SELECT f.id, f.condo_id AS condoId, f.unit_id AS unitId,
  u.label AS unitLabel, u.block, f.competence, f.amount_cents AS amountCents,
  f.due_date AS dueDate, f.status, f.paid_cents AS paidCents, f.paid_at AS paidAt
  FROM fees f JOIN units u ON u.id = f.unit_id`;

function getFee(c: Ctx, feeId: string): FeeRow {
  const row = deps(c).db.get<FeeRow>(
    `${FEE_SELECT} WHERE f.id = ? AND f.company_id = ?`,
    feeId,
    session(c).companyId,
  );
  if (!row) throw new HttpError(404, "Taxa não encontrada.");
  return row;
}
function decorate(c: Ctx, fee: FeeRow) {
  const condo = getCondo(c, fee.condoId);
  const due = dueBreakdown(fee.amountCents, fee.dueDate, todaySP(), condo);
  const remainingCents =
    fee.status === "cancelled"
      ? 0
      : Math.max(0, due.totalCents - fee.paidCents);
  return {
    ...fee,
    fineCents: due.fineCents,
    interestCents: due.interestCents,
    totalCents: due.totalCents,
    daysLate: due.daysLate,
    remainingCents,
    overdue: fee.status === "open" && due.daysLate > 0,
  };
}

/** Responsável pela unidade: proprietário primeiro, depois inquilino. */
function contactOf(c: Ctx, unitId: string) {
  const resident = deps(c).db.get<{ name: string; phone: string }>(
    `SELECT name, phone FROM residents WHERE unit_id = ?
     ORDER BY CASE role WHEN 'owner' THEN 0 ELSE 1 END, created_at LIMIT 1`,
    unitId,
  );
  return {
    contactName: resident?.name ?? "",
    contactPhone: resident?.phone ?? "",
  };
}

export function feeRoutes(app: App): void {
  app.get("/api/condos/:id/fees", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const competence = c.req.query("competence") ?? "";
    const rows = competence
      ? deps(c).db.all<FeeRow>(
          `${FEE_SELECT} WHERE f.condo_id = ? AND f.competence = ?
           ORDER BY u.block, u.label`,
          condo.id,
          competence,
        )
      : deps(c).db.all<FeeRow>(
          `${FEE_SELECT} WHERE f.condo_id = ? ORDER BY f.competence DESC, u.block, u.label LIMIT 600`,
          condo.id,
        );
    const fees = rows.map((fee) => decorate(c, fee));
    const open = fees.filter((f) => f.status === "open");
    return c.json({
      fees,
      summary: {
        openCents: open.reduce((acc, f) => acc + f.remainingCents, 0),
        overdueCents: open
          .filter((f) => f.overdue)
          .reduce((acc, f) => acc + f.remainingCents, 0),
        overdueCount: open.filter((f) => f.overdue).length,
        paidCents: fees
          .filter((f) => f.status === "paid")
          .reduce((acc, f) => acc + f.paidCents, 0),
      },
    });
  });

  app.post("/api/condos/:id/fees/generate", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<{ competence?: unknown; totalCents?: unknown }>(c);
    const competence = requireText(input.competence, "a competência", 7);
    if (!isCompetence(competence))
      throw new HttpError(400, "A competência é no formato AAAA-MM.");
    const totalCents = requireInt(
      input.totalCents,
      "o orçamento do mês em centavos",
      100,
      1_000_000_000,
    );
    const units = deps(c).db.all<{ id: string; fractionPpm: number }>(
      "SELECT id, fraction_ppm AS fractionPpm FROM units WHERE condo_id = ? ORDER BY block, label",
      condo.id,
    );
    if (units.length === 0)
      throw new HttpError(400, "Cadastre as unidades antes de gerar a taxa.");
    if (units.every((u) => u.fractionPpm === 0))
      throw new HttpError(
        400,
        "Informe a fração ideal das unidades para fazer o rateio.",
      );
    const shares = apportion(
      totalCents,
      units.map((u) => ({ unitId: u.id, fractionPpm: u.fractionPpm })),
    );
    const dueDate = dueDateFor(competence, condo.dueDay);
    let created = 0;
    let skipped = 0;
    deps(c).db.tx(() => {
      for (const unit of units) {
        const exists = deps(c).db.get(
          "SELECT id FROM fees WHERE unit_id = ? AND competence = ?",
          unit.id,
          competence,
        );
        if (exists) {
          skipped += 1;
          continue;
        }
        deps(c).db.run(
          `INSERT INTO fees (id, company_id, condo_id, unit_id, competence, amount_cents,
           due_date, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
          id("fee"),
          session(c).companyId,
          condo.id,
          unit.id,
          competence,
          shares.get(unit.id) ?? 0,
          dueDate,
          nowIso(),
        );
        created += 1;
      }
    });
    return c.json({ created, skipped, dueDate }, 201);
  });

  app.post("/api/fees/:id/charge", async (c: Ctx) => {
    const fee = getFee(c, param(c, "id"));
    if (fee.status !== "open")
      throw new HttpError(409, "Só é possível cobrar taxa em aberto.");
    const view = decorate(c, fee);
    const input = await body<{
      provider?: unknown;
      amountCents?: unknown;
      installments?: unknown;
    }>(c);
    const condo = getCondo(c, fee.condoId);
    const charge = await createCharge(
      deps(c).db,
      {
        companyId: session(c).companyId,
        companyName: condo.name,
        purpose: "fee",
        refId: fee.id,
        title:
          `Taxa condominial ${fee.competence} — unidade ${fee.block} ${fee.unitLabel}`.trim(),
        provider: requireText(input.provider, "o meio de cobrança", 30),
        amountCents: requireInt(
          input.amountCents,
          "o valor em centavos",
          100,
          1_000_000_000,
        ),
        installments: requireInt(input.installments ?? 1, "as parcelas", 1, 12),
        maxCents: view.remainingCents,
      },
      deps(c).paymentEnv,
      deps(c).fetchFn,
    );
    return c.json({ charge }, 201);
  });

  app.post("/api/fees/:id/payments", async (c: Ctx) => {
    const fee = getFee(c, param(c, "id"));
    if (fee.status !== "open")
      throw new HttpError(
        409,
        "Só é possível registrar recebimento em taxa em aberto.",
      );
    const view = decorate(c, fee);
    const input = await body<{ amountCents?: unknown; method?: unknown }>(c);
    const amountCents = requireInt(
      input.amountCents,
      "o valor recebido em centavos",
      1,
      view.remainingCents,
    );
    const method = optionalText(input.method, 30) || "manual";
    deps(c).db.tx(() =>
      applyFeePayment(deps(c).db, fee.id, amountCents, method, todaySP()),
    );
    return c.json({ fee: decorate(c, getFee(c, fee.id)) });
  });

  app.post("/api/fees/:id/cancel", (c: Ctx) => {
    const fee = getFee(c, param(c, "id"));
    if (fee.paidCents > 0)
      throw new HttpError(
        409,
        "Taxa com recebimento lançado não pode ser cancelada.",
      );
    deps(c).db.run("UPDATE fees SET status = 'cancelled' WHERE id = ?", fee.id);
    return c.json({ fee: decorate(c, getFee(c, fee.id)) });
  });

  app.get("/api/fees/:id/charges", (c: Ctx) => {
    const fee = getFee(c, param(c, "id"));
    const charges = deps(c).db.all<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE company_id = ? AND purpose = 'fee'
       AND ref_id = ? ORDER BY created_at DESC`,
      session(c).companyId,
      fee.id,
    );
    const payments = deps(c).db.all(
      `SELECT id, amount_cents AS amountCents, method, paid_at AS paidAt
       FROM fee_payments WHERE fee_id = ? ORDER BY paid_at, created_at`,
      fee.id,
    );
    return c.json({ charges, payments });
  });

  app.get("/api/payments/:id/receipt", (c: Ctx) => {
    const receipt = deps(c).db.get<{
      id: string;
      amountCents: number;
      method: string;
      paidAt: string;
      feeId: string;
    }>(
      `SELECT p.id, p.amount_cents AS amountCents, p.method, p.paid_at AS paidAt,
       p.fee_id AS feeId FROM fee_payments p WHERE p.id = ? AND p.company_id = ?`,
      param(c, "id"),
      session(c).companyId,
    );
    if (!receipt) throw new HttpError(404, "Recebimento não encontrado.");
    const fee = decorate(c, getFee(c, receipt.feeId));
    const condo = getCondo(c, fee.condoId);
    return c.json({
      receipt: {
        ...receipt,
        condoName: condo.name,
        condoDocument: condo.document,
        unitLabel: fee.unitLabel,
        block: fee.block,
        competence: fee.competence,
        payerName: contactOf(c, fee.unitId).contactName,
        feeTotalCents: fee.totalCents,
        feePaidCents: fee.paidCents,
        feeRemainingCents: fee.remainingCents,
        feeStatus: fee.status,
      },
    });
  });

  app.get("/api/condos/:id/delinquency", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const rows = deps(c).db.all<FeeRow>(
      `${FEE_SELECT} WHERE f.condo_id = ? AND f.status = 'open' ORDER BY f.due_date`,
      condo.id,
    );
    const overdue = rows
      .map((fee) => decorate(c, fee))
      .filter((fee) => fee.overdue);
    const byUnit = new Map<
      string,
      {
        unitId: string;
        unitLabel: string;
        block: string;
        contactName: string;
        contactPhone: string;
        fees: number;
        totalCents: number;
        oldestDue: string;
      }
    >();
    for (const fee of overdue) {
      const entry = byUnit.get(fee.unitId) ?? {
        unitId: fee.unitId,
        ...contactOf(c, fee.unitId),
        unitLabel: fee.unitLabel,
        block: fee.block,
        fees: 0,
        totalCents: 0,
        oldestDue: fee.dueDate,
      };
      entry.fees += 1;
      entry.totalCents += fee.remainingCents;
      if (fee.dueDate < entry.oldestDue) entry.oldestDue = fee.dueDate;
      byUnit.set(fee.unitId, entry);
    }
    return c.json({
      units: [...byUnit.values()].sort((a, b) => b.totalCents - a.totalCents),
      totalCents: overdue.reduce((acc, f) => acc + f.remainingCents, 0),
    });
  });
}
