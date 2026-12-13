import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { apportion, dueBreakdown, dueDateFor } from "../src/domain.js";
import { pixCode } from "../src/payments.js";
import { signHmacHex, todaySP } from "../src/util.js";

interface Client {
  cookie: string;
  call: (
    path: string,
    options?: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
      raw?: string;
    },
  ) => Promise<{ status: number; data: Record<string, never> }>;
}

function makeApp(extra: Record<string, unknown> = {}) {
  const db = new Db(":memory:");
  const sent: { to: string; text: string }[] = [];
  const app = createApp({
    db,
    mailer: {
      configured: true,
      async send(to: string, _subject: string, text: string) {
        sent.push({ to, text });
      },
    },
    paymentEnv: {
      pixKey: "condominio@exemplo.com.br",
      pixCity: "SAO PAULO",
      stripeKey: "",
      mercadoPagoToken: "",
      appUrl: "http://localhost:4173",
    },
    fetchFn: (async () => {
      throw new Error("sem rede nos testes");
    }) as typeof fetch,
    stripeWebhookSecret: "whsec_teste",
    mpWebhookSecret: "mp_teste",
    ...extra,
  });
  return { app, db, sent };
}

function client(app: ReturnType<typeof createApp>): Client {
  const state: Client = {
    cookie: "",
    async call(path, options = {}) {
      const res = await app.request(path, {
        method: options.method ?? "GET",
        headers: {
          ...(options.body || options.raw
            ? { "Content-Type": "application/json" }
            : {}),
          ...(state.cookie ? { Cookie: state.cookie } : {}),
          ...(options.headers ?? {}),
        },
        body:
          options.raw ??
          (options.body ? JSON.stringify(options.body) : undefined),
      });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) state.cookie = setCookie.split(";")[0];
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        never
      >;
      return { status: res.status, data };
    },
  };
  return state;
}

async function register(
  app: ReturnType<typeof createApp>,
  email = "eu@exemplo.com",
) {
  const c = client(app);
  const res = await c.call("/api/auth/register", {
    method: "POST",
    body: {
      name: "Edson Exemplo",
      email,
      password: "senha-forte-1",
      companyName: "Administradora Exemplo",
    },
  });
  expect(res.status).toBe(201);
  return c;
}

async function seedCondo(c: Client) {
  const condo = await c.call("/api/condos", {
    method: "POST",
    body: {
      name: "Residencial Aurora",
      address: "Rua A, 100",
      dueDay: 10,
      fineBp: 200,
      interestBp: 100,
    },
  });
  expect(condo.status).toBe(201);
  const condoId = (condo.data as { condo: { id: string } }).condo.id;
  const units: string[] = [];
  for (const [label, fractionPpm] of [
    ["101", 250000],
    ["102", 250000],
    ["201", 500000],
  ] as const) {
    const unit = await c.call(`/api/condos/${condoId}/units`, {
      method: "POST",
      body: { label, block: "A", fractionPpm },
    });
    expect(unit.status).toBe(201);
    units.push((unit.data as { unit: { id: string } }).unit.id);
  }
  return { condoId, units };
}

describe("domínio", () => {
  it("rateia pela fração ideal com resto determinístico", () => {
    const shares = apportion(100001, [
      { unitId: "a", fractionPpm: 250000 },
      { unitId: "b", fractionPpm: 250000 },
      { unitId: "c", fractionPpm: 500000 },
    ]);
    expect(shares.get("a")).toBe(25000);
    expect(shares.get("b")).toBe(25000);
    expect(shares.get("c")).toBe(50001);
    const total = [...shares.values()].reduce((acc, v) => acc + v, 0);
    expect(total).toBe(100001);
  });

  it("normaliza quando as frações não somam 100%", () => {
    const shares = apportion(90000, [
      { unitId: "a", fractionPpm: 100000 },
      { unitId: "b", fractionPpm: 200000 },
    ]);
    expect(shares.get("a")).toBe(30000);
    expect(shares.get("b")).toBe(60000);
  });

  it("calcula multa e juros pro-rata die", () => {
    const due = dueBreakdown(100000, "2026-01-10", "2026-02-09", {
      fineBp: 200,
      interestBp: 100,
    });
    expect(due.daysLate).toBe(30);
    expect(due.fineCents).toBe(2000);
    expect(due.interestCents).toBe(1000);
    expect(due.totalCents).toBe(103000);
    expect(
      dueBreakdown(100000, "2026-01-10", "2026-01-10", {
        fineBp: 200,
        interestBp: 100,
      }).totalCents,
    ).toBe(100000);
  });

  it("vencimento respeita o fim do mês", () => {
    expect(dueDateFor("2026-02", 28)).toBe("2026-02-28");
    expect(dueDateFor("2026-01", 10)).toBe("2026-01-10");
  });

  it("pix copia-e-cola tem CRC válido e valor", () => {
    const code = pixCode(
      "chave@exemplo.com",
      "Residencial Aurora",
      "SAO PAULO",
      62500,
      "chg123",
    );
    expect(code).toContain("BR.GOV.BCB.PIX");
    expect(code).toContain("5406625.00");
    expect(code).toMatch(/6304[0-9A-F]{4}$/);
  });
});

describe("conta e condomínios", () => {
  it("registra, entra, sai e isola contas", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const me = await c.call("/api/me");
    expect(me.status).toBe(200);
    const { condoId } = await seedCondo(c);
    const other = await register(app, "outra@exemplo.com");
    const list = await other.call("/api/condos");
    expect((list.data as { condos: unknown[] }).condos).toHaveLength(0);
    const denied = await other.call(`/api/condos/${condoId}/units`);
    expect(denied.status).toBe(404);
    await c.call("/api/auth/logout", { method: "POST" });
    const after = await c.call("/api/me");
    expect(after.status).toBe(401);
    const login = await c.call("/api/auth/login", {
      method: "POST",
      body: { email: "eu@exemplo.com", password: "senha-forte-1" },
    });
    expect(login.status).toBe(200);
  });

  it("recupera senha por e-mail e invalida sessões", async () => {
    const { app, sent } = makeApp();
    const c = await register(app);
    const forgot = await c.call("/api/auth/forgot", {
      method: "POST",
      body: { email: "eu@exemplo.com" },
    });
    expect(forgot.status).toBe(200);
    expect(sent).toHaveLength(1);
    const tokenMatch = sent[0].text.match(/reset=([A-Za-z0-9_-]+)/);
    expect(tokenMatch).not.toBeNull();
    const reset = await c.call("/api/auth/reset", {
      method: "POST",
      body: { token: tokenMatch?.[1], password: "nova-senha-2" },
    });
    expect(reset.status).toBe(200);
    const me = await c.call("/api/me");
    expect(me.status).toBe(401);
    const login = await c.call("/api/auth/login", {
      method: "POST",
      body: { email: "eu@exemplo.com", password: "nova-senha-2" },
    });
    expect(login.status).toBe(200);
  });

  it("sem SMTP a recuperação falha visível", async () => {
    const { app } = makeApp({
      mailer: {
        configured: false,
        async send() {
          const { HttpError } = await import("../src/util.js");
          throw new HttpError(503, "Meu e-mail (SMTP) não está configurado.");
        },
      },
    });
    const c = await register(app);
    const forgot = await c.call("/api/auth/forgot", {
      method: "POST",
      body: { email: "eu@exemplo.com" },
    });
    expect(forgot.status).toBe(503);
  });

  it("respeita limite do plano e valida foto", async () => {
    const { app } = makeApp();
    const c = await register(app);
    await seedCondo(c);
    const second = await c.call("/api/condos", {
      method: "POST",
      body: { name: "Outro" },
    });
    expect(second.status).toBe(403);
    const badPhoto = await c.call("/api/condos", {
      method: "POST",
      body: { name: "Foto ruim", photo: "data:text/plain;base64,AAAA" },
    });
    expect(badPhoto.status).toBe(400);
  });

  it("morador com foto entra e sai", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId, units } = await seedCondo(c);
    const photo = "data:image/png;base64,iVBORw0KGgo=";
    const resident = await c.call(`/api/condos/${condoId}/residents`, {
      method: "POST",
      body: { unitId: units[0], name: "Marina Duarte", role: "owner", photo },
    });
    expect(resident.status).toBe(201);
    const detail = await c.call(`/api/condos/${condoId}/units`);
    const residents = (detail.data as { residents: { photo: string }[] })
      .residents;
    expect(residents[0].photo).toBe(photo);
  });
});

describe("taxas e cobrança", () => {
  it("gera rateio, cobra parcial via Pix e quita com recebimento", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await seedCondo(c);
    const competence = todaySP().slice(0, 7);
    const gen = await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence, totalCents: 400000 },
    });
    expect(gen.status).toBe(201);
    expect((gen.data as { created: number }).created).toBe(3);
    const again = await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence, totalCents: 400000 },
    });
    expect((again.data as { skipped: number }).skipped).toBe(3);
    const list = await c.call(
      `/api/condos/${condoId}/fees?competence=${competence}`,
    );
    const fees = (
      list.data as {
        fees: { id: string; amountCents: number; remainingCents: number }[];
      }
    ).fees;
    expect(fees.map((f) => f.amountCents).sort()).toEqual([
      100000, 100000, 200000,
    ]);
    const fee = fees[0];
    const charge = await c.call(`/api/fees/${fee.id}/charge`, {
      method: "POST",
      body: { provider: "pix", amountCents: 50000, installments: 2 },
    });
    expect(charge.status).toBe(201);
    const chargeData = (
      charge.data as { charge: { pixCode: string; installments: number } }
    ).charge;
    expect(chargeData.pixCode).toContain("BR.GOV.BCB.PIX");
    expect(chargeData.installments).toBe(2);
    const tooMuch = await c.call(`/api/fees/${fee.id}/charge`, {
      method: "POST",
      body: {
        provider: "pix",
        amountCents: fee.remainingCents + 100,
        installments: 1,
      },
    });
    expect(tooMuch.status).toBe(400);
    const pay = await c.call(`/api/fees/${fee.id}/payments`, {
      method: "POST",
      body: { amountCents: fee.remainingCents, method: "pix-manual" },
    });
    expect(pay.status).toBe(200);
    expect((pay.data as { fee: { status: string } }).fee.status).toBe("paid");
  });

  it("provedor sem configuração dá erro claro, nunca demo", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await seedCondo(c);
    const competence = todaySP().slice(0, 7);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence, totalCents: 100000 },
    });
    const list = await c.call(
      `/api/condos/${condoId}/fees?competence=${competence}`,
    );
    const fee = (list.data as { fees: { id: string }[] }).fees[0];
    const stripe = await c.call(`/api/fees/${fee.id}/charge`, {
      method: "POST",
      body: { provider: "stripe", amountCents: 10000, installments: 1 },
    });
    expect(stripe.status).toBe(503);
    expect(JSON.stringify(stripe.data)).toContain("STRIPE_SECRET_KEY");
  });

  it("inadimplência soma vencidas com multa e juros", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await seedCondo(c);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: "2020-01", totalCents: 400000 },
    });
    const del = await c.call(`/api/condos/${condoId}/delinquency`);
    const data = del.data as { units: unknown[]; totalCents: number };
    expect(data.units).toHaveLength(3);
    expect(data.totalCents).toBeGreaterThan(400000);
  });

  it("webhook Stripe assinado quita a taxa uma vez só", async () => {
    const { app, db } = makeApp();
    const c = await register(app);
    const { condoId } = await seedCondo(c);
    const competence = todaySP().slice(0, 7);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence, totalCents: 100000 },
    });
    const list = await c.call(
      `/api/condos/${condoId}/fees?competence=${competence}`,
    );
    const fee = (
      list.data as { fees: { id: string; remainingCents: number }[] }
    ).fees[0];
    db.run(
      `INSERT INTO charges (id, company_id, purpose, ref_id, provider, status, amount_cents, created_at)
       SELECT 'chg_teste', company_id, 'fee', id, 'stripe', 'pending', ?, '2026-01-01' FROM fees WHERE id = ?`,
      fee.remainingCents,
      fee.id,
    );
    const payload = JSON.stringify({
      id: "evt_1",
      type: "checkout.session.completed",
      data: { object: { metadata: { charge_id: "chg_teste" } } },
    });
    const ts = Math.floor(Date.now() / 1000);
    const signature = `t=${ts},v1=${signHmacHex(`${ts}.${payload}`, "whsec_teste")}`;
    const bad = await c.call("/api/webhooks/stripe", {
      method: "POST",
      raw: payload,
      headers: { "stripe-signature": "t=1,v1=errada" },
    });
    expect(bad.status).toBe(400);
    const ok = await c.call("/api/webhooks/stripe", {
      method: "POST",
      raw: payload,
      headers: { "stripe-signature": signature },
    });
    expect(ok.status).toBe(200);
    const replay = await c.call("/api/webhooks/stripe", {
      method: "POST",
      raw: payload,
      headers: { "stripe-signature": signature },
    });
    expect(replay.status).toBe(200);
    const after = await c.call(
      `/api/condos/${condoId}/fees?competence=${competence}`,
    );
    const paid = (
      after.data as {
        fees: { id: string; status: string; paidCents: number }[];
      }
    ).fees.find((f) => f.id === fee.id);
    expect(paid?.status).toBe("paid");
    expect(paid?.paidCents).toBe(fee.remainingCents);
  });
});

describe("assembleia, ocorrência, portaria e contas", () => {
  it("assembleia vota por unidade e gera ata", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId, units } = await seedCondo(c);
    const created = await c.call(`/api/condos/${condoId}/assemblies`, {
      method: "POST",
      body: {
        title: "Assembleia ordinária",
        heldOn: "2026-12-20",
        location: "Salão de festas",
        items: ["Aprovar o orçamento de 2027", "Trocar a portaria"],
      },
    });
    expect(created.status).toBe(201);
    const assembly = (
      created.data as { assembly: { id: string; items: { id: string }[] } }
    ).assembly;
    const earlyVote = await c.call(
      `/api/assemblies/${assembly.id}/items/${assembly.items[0].id}/vote`,
      { method: "POST", body: { unitId: units[0], choice: "yes" } },
    );
    expect(earlyVote.status).toBe(409);
    await c.call(`/api/assemblies/${assembly.id}/status`, {
      method: "POST",
      body: { status: "open" },
    });
    await c.call(
      `/api/assemblies/${assembly.id}/items/${assembly.items[0].id}/vote`,
      {
        method: "POST",
        body: { unitId: units[0], choice: "yes" },
      },
    );
    await c.call(
      `/api/assemblies/${assembly.id}/items/${assembly.items[0].id}/vote`,
      {
        method: "POST",
        body: { unitId: units[2], choice: "no" },
      },
    );
    const minutes = await c.call(
      `/api/assemblies/${assembly.id}/minutes/generate`,
      {
        method: "POST",
      },
    );
    const view = (
      minutes.data as {
        assembly: {
          status: string;
          minutes: string;
          items: { tally: { yesPpm: number; noPpm: number } }[];
        };
      }
    ).assembly;
    expect(view.status).toBe("closed");
    expect(view.minutes).toContain("Aprovar o orçamento de 2027");
    expect(view.items[0].tally.yesPpm).toBe(250000);
    expect(view.items[0].tally.noPpm).toBe(500000);
  });

  it("ocorrência, visitante e encomenda mudam de estado", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId, units } = await seedCondo(c);
    const ticket = await c.call(`/api/condos/${condoId}/tickets`, {
      method: "POST",
      body: {
        title: "Vazamento na garagem",
        unitId: units[0],
        priority: "high",
      },
    });
    const ticketId = (ticket.data as { id: string }).id;
    await c.call(`/api/tickets/${ticketId}/status`, {
      method: "POST",
      body: { status: "resolved" },
    });
    const visitor = await c.call(`/api/condos/${condoId}/visitors`, {
      method: "POST",
      body: { name: "Carlos Entregador", unitId: units[1], purpose: "Entrega" },
    });
    await c.call(`/api/visitors/${(visitor.data as { id: string }).id}/exit`, {
      method: "POST",
    });
    const pkg = await c.call(`/api/condos/${condoId}/packages`, {
      method: "POST",
      body: {
        unitId: units[1],
        description: "Caixa média",
        carrier: "Correios",
      },
    });
    await c.call(`/api/packages/${(pkg.data as { id: string }).id}/deliver`, {
      method: "POST",
    });
    const gate = await c.call(`/api/condos/${condoId}/gate`);
    const gateData = gate.data as {
      visitors: { exitedAt: string }[];
      packages: { deliveredAt: string }[];
    };
    expect(gateData.visitors[0].exitedAt).not.toBe("");
    expect(gateData.packages[0].deliveredAt).not.toBe("");
    const tickets = await c.call(`/api/condos/${condoId}/tickets`);
    expect(
      (tickets.data as { tickets: { status: string }[] }).tickets[0].status,
    ).toBe("resolved");
  });

  it("prestação de contas fecha receitas, despesas e saldo", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await seedCondo(c);
    const competence = todaySP().slice(0, 7);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence, totalCents: 400000 },
    });
    const list = await c.call(
      `/api/condos/${condoId}/fees?competence=${competence}`,
    );
    const fee = (
      list.data as { fees: { id: string; remainingCents: number }[] }
    ).fees[0];
    await c.call(`/api/fees/${fee.id}/payments`, {
      method: "POST",
      body: { amountCents: fee.remainingCents, method: "transfer" },
    });
    await c.call(`/api/condos/${condoId}/ledger`, {
      method: "POST",
      body: {
        kind: "expense",
        category: "Limpeza",
        description: "Equipe de limpeza",
        amountCents: 30000,
        entryDate: `${competence}-05`,
      },
    });
    await c.call(`/api/condos/${condoId}/ledger`, {
      method: "POST",
      body: {
        kind: "income",
        category: "Salão",
        description: "Aluguel do salão",
        amountCents: 20000,
        entryDate: `${competence}-06`,
      },
    });
    const report = await c.call(
      `/api/condos/${condoId}/report?month=${competence}`,
    );
    const data = report.data as {
      feesReceivedCents: number;
      incomeCents: number;
      expensesCents: number;
      balanceCents: number;
    };
    expect(data.feesReceivedCents).toBe(fee.remainingCents);
    expect(data.incomeCents).toBe(fee.remainingCents + 20000);
    expect(data.expensesCents).toBe(30000);
    expect(data.balanceCents).toBe(data.incomeCents - 30000);
  });

  it("plano cobra parcial 1-12x e dashboard resume", async () => {
    const { app } = makeApp();
    const c = await register(app);
    await seedCondo(c);
    const charge = await c.call("/api/plan/charge", {
      method: "POST",
      body: {
        planId: "profissional",
        provider: "pix",
        amountCents: 17450,
        installments: 12,
      },
    });
    expect(charge.status).toBe(201);
    const bad = await c.call("/api/plan/charge", {
      method: "POST",
      body: {
        planId: "profissional",
        provider: "pix",
        amountCents: 17450,
        installments: 13,
      },
    });
    expect(bad.status).toBe(400);
    const dash = await c.call("/api/dashboard");
    expect((dash.data as { condos: number; units: number }).condos).toBe(1);
    expect((dash.data as { units: number }).units).toBe(3);
  });
});
