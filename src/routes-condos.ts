import {
  CONDO_COLS,
  body,
  deps,
  getCondo,
  getUnit,
  nextPhoto,
  optionalText,
  param,
  requireInt,
  requireText,
  session,
  type CondoRow,
  type App,
  type Ctx,
} from "./context.js";
import { planById } from "./domain.js";
import { HttpError, checkPhoto, id, nowIso } from "./util.js";

interface CondoInput {
  name?: unknown;
  address?: unknown;
  document?: unknown;
  photo?: unknown;
  dueDay?: unknown;
  fineBp?: unknown;
  interestBp?: unknown;
}
function condoFields(input: CondoInput) {
  return {
    name: requireText(input.name, "o nome do condomínio"),
    address: optionalText(input.address, 300),
    document: optionalText(input.document, 40),
    photo: checkPhoto(input.photo),
    dueDay: requireInt(input.dueDay ?? 10, "o dia do vencimento", 1, 28),
    fineBp: requireInt(input.fineBp ?? 200, "a multa em pontos-base", 0, 1000),
    interestBp: requireInt(
      input.interestBp ?? 100,
      "os juros em pontos-base",
      0,
      1000,
    ),
  };
}
const UNIT_COLS = `id, condo_id AS condoId, label, block, fraction_ppm AS fractionPpm,
  created_at AS createdAt`;
const RESIDENT_COLS = `id, condo_id AS condoId, unit_id AS unitId, name, role, email,
  phone, document, photo, created_at AS createdAt`;

export function condoRoutes(app: App): void {
  app.get("/api/condos", (c: Ctx) => {
    const rows = deps(c).db.all<CondoRow & { units: number }>(
      `SELECT ${CONDO_COLS.split(",")
        .map((col) => `c.${col.trim()}`)
        .join(", ")},
       (SELECT COUNT(*) FROM units u WHERE u.condo_id = c.id) AS units
       FROM condos c WHERE c.company_id = ? ORDER BY c.name`,
      session(c).companyId,
    );
    return c.json({ condos: rows });
  });

  app.post("/api/condos", async (c: Ctx) => {
    const input = await body<CondoInput>(c);
    const f = condoFields(input);
    const s = session(c);
    const plan = planById(s.plan);
    const count = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM condos WHERE company_id = ?",
      s.companyId,
    );
    if ((count?.n ?? 0) >= plan.maxCondos)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita até ${plan.maxCondos} condomínio(s). Suba de plano para cadastrar outro.`,
      );
    const condoId = id("cnd");
    deps(c).db.run(
      `INSERT INTO condos (id, company_id, name, address, document, photo, due_day,
       fine_bp, interest_bp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      condoId,
      s.companyId,
      f.name,
      f.address,
      f.document,
      f.photo,
      f.dueDay,
      f.fineBp,
      f.interestBp,
      nowIso(),
    );
    return c.json({ condo: getCondo(c, condoId) }, 201);
  });

  app.put("/api/condos/:id", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<CondoInput>(c);
    const f = condoFields(input);
    deps(c).db.run(
      `UPDATE condos SET name = ?, address = ?, document = ?, photo = ?, due_day = ?,
       fine_bp = ?, interest_bp = ? WHERE id = ?`,
      f.name,
      f.address,
      f.document,
      nextPhoto(input.photo, condo.photo),
      f.dueDay,
      f.fineBp,
      f.interestBp,
      condo.id,
    );
    return c.json({ condo: getCondo(c, condo.id) });
  });

  app.delete("/api/condos/:id", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const db = deps(c).db;
    db.tx(() => {
      for (const table of [
        "fee_payments",
        "fees",
        "residents",
        "tickets",
        "visitors",
        "packages",
        "ledger",
        "units",
      ])
        db.run(`DELETE FROM ${table} WHERE condo_id = ?`, condo.id);
      db.run(
        `DELETE FROM votes WHERE item_id IN (SELECT ai.id FROM agenda_items ai
         JOIN assemblies a ON a.id = ai.assembly_id WHERE a.condo_id = ?)`,
        condo.id,
      );
      db.run(
        `DELETE FROM agenda_items WHERE assembly_id IN
         (SELECT id FROM assemblies WHERE condo_id = ?)`,
        condo.id,
      );
      db.run("DELETE FROM assemblies WHERE condo_id = ?", condo.id);
      db.run("DELETE FROM condos WHERE id = ?", condo.id);
    });
    return c.json({ ok: true });
  });

  app.get("/api/condos/:id/units", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const units = deps(c).db.all(
      `SELECT ${UNIT_COLS} FROM units WHERE condo_id = ? ORDER BY block, label`,
      condo.id,
    );
    const residents = deps(c).db.all(
      `SELECT ${RESIDENT_COLS} FROM residents WHERE condo_id = ? ORDER BY name`,
      condo.id,
    );
    return c.json({ units, residents });
  });

  app.post("/api/condos/:id/units", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<{
      label?: unknown;
      block?: unknown;
      fractionPpm?: unknown;
    }>(c);
    const s = session(c);
    const plan = planById(s.plan);
    const count = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM units WHERE company_id = ?",
      s.companyId,
    );
    if ((count?.n ?? 0) >= plan.maxUnits)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita até ${plan.maxUnits} unidades. Suba de plano para cadastrar outra.`,
      );
    const label = requireText(input.label, "o número da unidade", 40);
    const block = optionalText(input.block, 40);
    const fractionPpm = requireInt(
      input.fractionPpm ?? 0,
      "a fração ideal",
      0,
      1_000_000,
    );
    const unitId = id("unt");
    try {
      deps(c).db.run(
        `INSERT INTO units (id, company_id, condo_id, label, block, fraction_ppm, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        unitId,
        s.companyId,
        condo.id,
        label,
        block,
        fractionPpm,
        nowIso(),
      );
    } catch {
      throw new HttpError(409, "Essa unidade já existe nesse bloco.");
    }
    return c.json({ unit: getUnit(c, unitId) }, 201);
  });

  app.put("/api/units/:id", async (c: Ctx) => {
    const unit = getUnit(c, param(c, "id"));
    const input = await body<{
      label?: unknown;
      block?: unknown;
      fractionPpm?: unknown;
    }>(c);
    try {
      deps(c).db.run(
        "UPDATE units SET label = ?, block = ?, fraction_ppm = ? WHERE id = ?",
        requireText(input.label, "o número da unidade", 40),
        optionalText(input.block, 40),
        requireInt(input.fractionPpm ?? 0, "a fração ideal", 0, 1_000_000),
        unit.id,
      );
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(409, "Essa unidade já existe nesse bloco.");
    }
    return c.json({ unit: getUnit(c, unit.id) });
  });

  app.delete("/api/units/:id", (c: Ctx) => {
    const unit = getUnit(c, param(c, "id"));
    const fees = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM fees WHERE unit_id = ? AND status != 'cancelled'",
      unit.id,
    );
    if ((fees?.n ?? 0) > 0)
      throw new HttpError(
        409,
        "Unidade com taxa lançada não pode ser apagada; cancele as taxas antes.",
      );
    const db = deps(c).db;
    db.tx(() => {
      // Sobram só taxas canceladas (sem recebimento) e votos ainda sem ata.
      db.run("DELETE FROM fees WHERE unit_id = ?", unit.id);
      db.run(
        `DELETE FROM votes WHERE unit_id = ? AND item_id IN
         (SELECT ai.id FROM agenda_items ai JOIN assemblies a
          ON a.id = ai.assembly_id WHERE a.status != 'closed')`,
        unit.id,
      );
      db.run("DELETE FROM residents WHERE unit_id = ?", unit.id);
      db.run("DELETE FROM units WHERE id = ?", unit.id);
    });
    return c.json({ ok: true });
  });

  app.post("/api/condos/:id/residents", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const unit = getUnit(
      c,
      requireText(input.unitId, "a unidade", 60),
      condo.id,
    );
    const role = input.role === "tenant" ? "tenant" : "owner";
    const residentId = id("res");
    deps(c).db.run(
      `INSERT INTO residents (id, company_id, condo_id, unit_id, name, role, email,
       phone, document, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      residentId,
      session(c).companyId,
      condo.id,
      unit.id,
      requireText(input.name, "o nome do morador"),
      role,
      optionalText(input.email, 200),
      optionalText(input.phone, 40),
      optionalText(input.document, 40),
      checkPhoto(input.photo),
      nowIso(),
    );
    const resident = deps(c).db.get(
      `SELECT ${RESIDENT_COLS} FROM residents WHERE id = ?`,
      residentId,
    );
    return c.json({ resident }, 201);
  });

  app.put("/api/residents/:id", async (c: Ctx) => {
    const current = deps(c).db.get<{
      id: string;
      condoId: string;
      photo: string;
    }>(
      "SELECT id, condo_id AS condoId, photo FROM residents WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    if (!current) throw new HttpError(404, "Morador não encontrado.");
    const input = await body<Record<string, unknown>>(c);
    const unit = getUnit(
      c,
      requireText(input.unitId, "a unidade", 60),
      current.condoId,
    );
    deps(c).db.run(
      `UPDATE residents SET unit_id = ?, name = ?, role = ?, email = ?, phone = ?,
       document = ?, photo = ? WHERE id = ?`,
      unit.id,
      requireText(input.name, "o nome do morador"),
      input.role === "tenant" ? "tenant" : "owner",
      optionalText(input.email, 200),
      optionalText(input.phone, 40),
      optionalText(input.document, 40),
      nextPhoto(input.photo, current.photo),
      current.id,
    );
    const resident = deps(c).db.get(
      `SELECT ${RESIDENT_COLS} FROM residents WHERE id = ?`,
      current.id,
    );
    return c.json({ resident });
  });

  app.delete("/api/residents/:id", (c: Ctx) => {
    deps(c).db.run(
      "DELETE FROM residents WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}
