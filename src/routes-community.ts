import {
  body,
  deps,
  getCondo,
  getUnit,
  nextPhoto,
  optionalText,
  param,
  requireText,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { HttpError, checkPhoto, id, isDate, nowIso, todaySP } from "./util.js";

function getAssembly(c: Ctx, assemblyId: string) {
  const row = deps(c).db.get<{
    id: string;
    condoId: string;
    title: string;
    heldOn: string;
    location: string;
    status: string;
    minutes: string;
  }>(
    `SELECT id, condo_id AS condoId, title, held_on AS heldOn, location, status, minutes
     FROM assemblies WHERE id = ? AND company_id = ?`,
    assemblyId,
    session(c).companyId,
  );
  if (!row) throw new HttpError(404, "Assembleia não encontrada.");
  return row;
}
function assemblyView(c: Ctx, assemblyId: string) {
  const assembly = getAssembly(c, assemblyId);
  const items = deps(c).db.all<{ id: string; title: string }>(
    "SELECT id, title FROM agenda_items WHERE assembly_id = ? ORDER BY position",
    assembly.id,
  );
  const units = deps(c).db.all<{ id: string; fractionPpm: number }>(
    "SELECT id, fraction_ppm AS fractionPpm FROM units WHERE condo_id = ?",
    assembly.condoId,
  );
  const fraction = new Map(units.map((u) => [u.id, u.fractionPpm]));
  return {
    ...assembly,
    items: items.map((item) => {
      const votes = deps(c).db.all<{ unitId: string; choice: string }>(
        "SELECT unit_id AS unitId, choice FROM votes WHERE item_id = ?",
        item.id,
      );
      const tally = {
        yes: 0,
        no: 0,
        abstain: 0,
        yesPpm: 0,
        noPpm: 0,
        abstainPpm: 0,
      };
      for (const vote of votes) {
        const ppm = fraction.get(vote.unitId) ?? 0;
        if (vote.choice === "yes") {
          tally.yes += 1;
          tally.yesPpm += ppm;
        } else if (vote.choice === "no") {
          tally.no += 1;
          tally.noPpm += ppm;
        } else {
          tally.abstain += 1;
          tally.abstainPpm += ppm;
        }
      }
      return { ...item, votes, tally };
    }),
  };
}

function agendaTitles(value: unknown): string[] {
  const items = Array.isArray(value)
    ? value.filter(
        (i): i is string => typeof i === "string" && i.trim().length > 0,
      )
    : [];
  if (items.length === 0)
    throw new HttpError(400, "Informe pelo menos um item na pauta.");
  return items.map((title) => title.trim().slice(0, 300));
}
function insertAgenda(c: Ctx, assemblyId: string, titles: string[]): void {
  titles.forEach((title, position) =>
    deps(c).db.run(
      "INSERT INTO agenda_items (id, assembly_id, title, position) VALUES (?, ?, ?, ?)",
      id("itm"),
      assemblyId,
      title,
      position,
    ),
  );
}

function ticketFields(c: Ctx, input: Record<string, unknown>, condoId: string) {
  return {
    unitId:
      typeof input.unitId === "string" && input.unitId
        ? getUnit(c, input.unitId, condoId).id
        : null,
    title: requireText(input.title, "o título da ocorrência"),
    description: optionalText(input.description, 2000),
    priority: ["low", "normal", "high"].includes(String(input.priority))
      ? String(input.priority)
      : "normal",
  };
}

export function communityRoutes(app: App): void {
  app.get("/api/condos/:id/assemblies", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const rows = deps(c).db.all<{ id: string }>(
      "SELECT id FROM assemblies WHERE condo_id = ? ORDER BY held_on DESC",
      condo.id,
    );
    return c.json({ assemblies: rows.map((r) => assemblyView(c, r.id)) });
  });

  app.post("/api/condos/:id/assemblies", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const heldOn = requireText(input.heldOn, "a data da assembleia", 10);
    if (!isDate(heldOn))
      throw new HttpError(400, "A data é no formato AAAA-MM-DD.");
    const items = agendaTitles(input.items);
    const assemblyId = id("asm");
    deps(c).db.tx(() => {
      deps(c).db.run(
        `INSERT INTO assemblies (id, company_id, condo_id, title, held_on, location, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
        assemblyId,
        session(c).companyId,
        condo.id,
        requireText(input.title, "o título da assembleia"),
        heldOn,
        optionalText(input.location, 200),
        nowIso(),
      );
      insertAgenda(c, assemblyId, items);
    });
    return c.json({ assembly: assemblyView(c, assemblyId) }, 201);
  });

  app.post("/api/assemblies/:id/status", async (c: Ctx) => {
    const assembly = getAssembly(c, param(c, "id"));
    const input = await body<{ status?: unknown }>(c);
    const status = requireText(input.status, "o status", 20);
    if (!["scheduled", "open", "closed", "cancelled"].includes(status))
      throw new HttpError(
        400,
        "O status é agendada, aberta, encerrada ou cancelada.",
      );
    if (assembly.status === "closed" || assembly.status === "cancelled")
      throw new HttpError(
        409,
        "Assembleia encerrada ou cancelada não muda de status.",
      );
    if (status === "cancelled" && assembly.status === "open")
      throw new HttpError(
        409,
        "Assembleia com votação aberta é encerrada com ata, não cancelada.",
      );
    deps(c).db.run(
      "UPDATE assemblies SET status = ? WHERE id = ?",
      status,
      assembly.id,
    );
    return c.json({ assembly: assemblyView(c, assembly.id) });
  });

  app.put("/api/assemblies/:id", async (c: Ctx) => {
    const assembly = getAssembly(c, param(c, "id"));
    if (assembly.status !== "scheduled")
      throw new HttpError(409, "Só é possível remarcar assembleia agendada.");
    const input = await body<Record<string, unknown>>(c);
    const heldOn = requireText(input.heldOn, "a data da assembleia", 10);
    if (!isDate(heldOn))
      throw new HttpError(400, "A data é no formato AAAA-MM-DD.");
    const title = requireText(input.title, "o título da assembleia");
    const items = input.items === undefined ? null : agendaTitles(input.items);
    deps(c).db.tx(() => {
      deps(c).db.run(
        "UPDATE assemblies SET title = ?, held_on = ?, location = ? WHERE id = ?",
        title,
        heldOn,
        optionalText(input.location, 200),
        assembly.id,
      );
      if (!items) return;
      deps(c).db.run(
        "DELETE FROM agenda_items WHERE assembly_id = ?",
        assembly.id,
      );
      insertAgenda(c, assembly.id, items);
    });
    return c.json({ assembly: assemblyView(c, assembly.id) });
  });

  app.post("/api/assemblies/:id/items/:itemId/vote", async (c: Ctx) => {
    const assembly = getAssembly(c, param(c, "id"));
    if (assembly.status !== "open")
      throw new HttpError(409, "Abra a assembleia antes de votar.");
    const item = deps(c).db.get<{ id: string }>(
      "SELECT id FROM agenda_items WHERE id = ? AND assembly_id = ?",
      param(c, "itemId"),
      assembly.id,
    );
    if (!item) throw new HttpError(404, "Item da pauta não encontrado.");
    const input = await body<{ unitId?: unknown; choice?: unknown }>(c);
    const unit = getUnit(
      c,
      requireText(input.unitId, "a unidade", 60),
      assembly.condoId,
    );
    const choice = requireText(input.choice, "o voto", 20);
    if (!["yes", "no", "abstain"].includes(choice))
      throw new HttpError(400, "O voto é sim, não ou abstenção.");
    deps(c).db.run(
      `INSERT INTO votes (id, item_id, unit_id, choice, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(item_id, unit_id) DO UPDATE SET choice = excluded.choice`,
      id("vot"),
      item.id,
      unit.id,
      choice,
      nowIso(),
    );
    return c.json({ assembly: assemblyView(c, assembly.id) });
  });

  app.put("/api/assemblies/:id/minutes", async (c: Ctx) => {
    const assembly = getAssembly(c, param(c, "id"));
    const input = await body<{ minutes?: unknown }>(c);
    deps(c).db.run(
      "UPDATE assemblies SET minutes = ? WHERE id = ?",
      optionalText(input.minutes, 20000),
      assembly.id,
    );
    return c.json({ assembly: assemblyView(c, assembly.id) });
  });

  app.post("/api/assemblies/:id/minutes/generate", (c: Ctx) => {
    const view = assemblyView(c, param(c, "id"));
    if (view.status === "cancelled")
      throw new HttpError(409, "Assembleia cancelada não gera ata.");
    const condo = getCondo(c, view.condoId);
    const lines = [
      `Ata da assembleia — ${view.title}`,
      `${condo.name} · ${view.heldOn}${view.location ? ` · ${view.location}` : ""}`,
      "",
      "Pauta e votação por unidade (contagem e fração ideal):",
    ];
    view.items.forEach((item, index) => {
      const t = item.tally;
      const pct = (ppm: number) =>
        `${(ppm / 10000).toFixed(2).replace(".", ",")}%`;
      lines.push(
        `${index + 1}. ${item.title} — sim: ${t.yes} (${pct(t.yesPpm)}), não: ${t.no} (${pct(t.noPpm)}), abstenções: ${t.abstain} (${pct(t.abstainPpm)}).`,
      );
    });
    lines.push("", "Assembleia encerrada e ata lavrada.");
    const minutes = lines.join("\n");
    deps(c).db.run(
      "UPDATE assemblies SET minutes = ?, status = 'closed' WHERE id = ?",
      minutes,
      view.id,
    );
    return c.json({ assembly: assemblyView(c, view.id) });
  });

  app.get("/api/condos/:id/tickets", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const tickets = deps(c).db.all(
      `SELECT t.id, t.unit_id AS unitId, u.label AS unitLabel, u.block, t.title,
       t.description, t.photo, t.status, t.priority, t.created_at AS createdAt,
       t.resolved_at AS resolvedAt
       FROM tickets t LEFT JOIN units u ON u.id = t.unit_id
       WHERE t.condo_id = ? ORDER BY t.created_at DESC`,
      condo.id,
    );
    return c.json({ tickets });
  });

  app.post("/api/condos/:id/tickets", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const f = ticketFields(c, input, condo.id);
    const ticketId = id("tkt");
    deps(c).db.run(
      `INSERT INTO tickets (id, company_id, condo_id, unit_id, title, description,
       photo, status, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      ticketId,
      session(c).companyId,
      condo.id,
      f.unitId,
      f.title,
      f.description,
      checkPhoto(input.photo),
      f.priority,
      nowIso(),
    );
    return c.json({ id: ticketId }, 201);
  });

  app.put("/api/tickets/:id", async (c: Ctx) => {
    const ticket = deps(c).db.get<{
      id: string;
      condoId: string;
      photo: string;
    }>(
      "SELECT id, condo_id AS condoId, photo FROM tickets WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    if (!ticket) throw new HttpError(404, "Ocorrência não encontrada.");
    const input = await body<Record<string, unknown>>(c);
    const f = ticketFields(c, input, ticket.condoId);
    deps(c).db.run(
      `UPDATE tickets SET unit_id = ?, title = ?, description = ?, photo = ?,
       priority = ? WHERE id = ?`,
      f.unitId,
      f.title,
      f.description,
      nextPhoto(input.photo, ticket.photo),
      f.priority,
      ticket.id,
    );
    return c.json({ id: ticket.id });
  });

  app.post("/api/tickets/:id/status", async (c: Ctx) => {
    const ticket = deps(c).db.get<{ id: string }>(
      "SELECT id FROM tickets WHERE id = ? AND company_id = ?",
      param(c, "id"),
      session(c).companyId,
    );
    if (!ticket) throw new HttpError(404, "Ocorrência não encontrada.");
    const input = await body<{ status?: unknown }>(c);
    const status = requireText(input.status, "o status", 20);
    if (!["open", "in_progress", "resolved", "cancelled"].includes(status))
      throw new HttpError(
        400,
        "O status é aberta, em andamento, resolvida ou cancelada.",
      );
    deps(c).db.run(
      "UPDATE tickets SET status = ?, resolved_at = ? WHERE id = ?",
      status,
      status === "resolved" ? todaySP() : "",
      ticket.id,
    );
    return c.json({ ok: true });
  });

  app.get("/api/condos/:id/gate", (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const visitors = deps(c).db.all(
      `SELECT v.id, v.unit_id AS unitId, u.label AS unitLabel, u.block, v.name,
       v.document, v.purpose, v.entered_at AS enteredAt, v.exited_at AS exitedAt
       FROM visitors v LEFT JOIN units u ON u.id = v.unit_id
       WHERE v.condo_id = ? AND (v.exited_at = '' OR v.id IN
       (SELECT id FROM visitors WHERE condo_id = ? ORDER BY entered_at DESC LIMIT 200))
       ORDER BY v.entered_at DESC`,
      condo.id,
      condo.id,
    );
    const packages = deps(c).db.all(
      `SELECT p.id, p.unit_id AS unitId, u.label AS unitLabel, u.block, p.description,
       p.carrier, p.received_by AS receivedBy, p.received_at AS receivedAt,
       p.delivered_at AS deliveredAt
       FROM packages p LEFT JOIN units u ON u.id = p.unit_id
       WHERE p.condo_id = ? AND (p.delivered_at = '' OR p.id IN
       (SELECT id FROM packages WHERE condo_id = ? ORDER BY received_at DESC LIMIT 200))
       ORDER BY p.received_at DESC`,
      condo.id,
      condo.id,
    );
    return c.json({ visitors, packages });
  });

  app.post("/api/condos/:id/visitors", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const unitId =
      typeof input.unitId === "string" && input.unitId
        ? getUnit(c, input.unitId, condo.id).id
        : null;
    const visitorId = id("vis");
    deps(c).db.run(
      `INSERT INTO visitors (id, company_id, condo_id, unit_id, name, document,
       purpose, entered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      visitorId,
      session(c).companyId,
      condo.id,
      unitId,
      requireText(input.name, "o nome do visitante"),
      optionalText(input.document, 40),
      optionalText(input.purpose, 200),
      nowIso(),
    );
    return c.json({ id: visitorId }, 201);
  });

  app.post("/api/visitors/:id/exit", (c: Ctx) => {
    deps(c).db.run(
      "UPDATE visitors SET exited_at = ? WHERE id = ? AND company_id = ? AND exited_at = ''",
      nowIso(),
      param(c, "id"),
      session(c).companyId,
    );
    return c.json({ ok: true });
  });

  app.post("/api/condos/:id/packages", async (c: Ctx) => {
    const condo = getCondo(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const unit = getUnit(
      c,
      requireText(input.unitId, "a unidade", 60),
      condo.id,
    );
    const packageId = id("pkg");
    deps(c).db.run(
      `INSERT INTO packages (id, company_id, condo_id, unit_id, description, carrier,
       received_by, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      packageId,
      session(c).companyId,
      condo.id,
      unit.id,
      requireText(input.description, "a descrição da encomenda"),
      optionalText(input.carrier, 100),
      optionalText(input.receivedBy, 100),
      nowIso(),
    );
    return c.json({ id: packageId }, 201);
  });

  app.post("/api/packages/:id/deliver", (c: Ctx) => {
    deps(c).db.run(
      "UPDATE packages SET delivered_at = ? WHERE id = ? AND company_id = ? AND delivered_at = ''",
      nowIso(),
      param(c, "id"),
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}
