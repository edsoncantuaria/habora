import { describe, expect, it } from "vitest";
import { todaySP } from "../src/util.js";
import { makeApp, register, type Client } from "./helpers.js";

const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
type Json = Record<string, never>;
const pick = <T>(data: Json, key: string) => data[key] as unknown as T;

async function buildCondo(c: Client) {
  const condo = pick<{ id: string }>(
    (
      await c.call("/api/condos", {
        method: "POST",
        body: {
          name: "Edifício Fluxo",
          photo: PHOTO,
          dueDay: 10,
          fineBp: 200,
          interestBp: 100,
        },
      })
    ).data,
    "condo",
  );
  const unitIds: string[] = [];
  for (const [label, fractionPpm] of [
    ["11", 400000],
    ["12", 600000],
  ] as const) {
    const res = await c.call(`/api/condos/${condo.id}/units`, {
      method: "POST",
      body: { label, block: "T", fractionPpm },
    });
    unitIds.push(pick<{ id: string }>(res.data, "unit").id);
  }
  return { condoId: condo.id, unitIds };
}

describe("telas conversam: dado criado no fluxo", () => {
  it("condomínio → unidade → morador com foto aparece em todas as telas", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId, unitIds } = await buildCondo(c);

    const resident = await c.call(`/api/condos/${condoId}/residents`, {
      method: "POST",
      body: {
        unitId: unitIds[0],
        name: "Lia Moura",
        role: "owner",
        photo: PHOTO,
      },
    });
    expect(resident.status).toBe(201);

    const list = await c.call("/api/condos");
    const condos = pick<{ id: string; photo: string }[]>(list.data, "condos");
    expect(condos[0].photo).toBe(PHOTO);

    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: todaySP().slice(0, 7), totalCents: 100000 },
    });
    const fees = pick<{ id: string; unitId: string; amountCents: number }[]>(
      (await c.call(`/api/condos/${condoId}/fees`)).data,
      "fees",
    );
    expect(fees.map((f) => f.amountCents).sort()).toEqual([40000, 60000]);

    const ticket = await c.call(`/api/condos/${condoId}/tickets`, {
      method: "POST",
      body: { title: "Luz queimada", unitId: unitIds[0], photo: PHOTO },
    });
    expect(ticket.status).toBe(201);
    const visitor = await c.call(`/api/condos/${condoId}/visitors`, {
      method: "POST",
      body: { name: "Técnico", unitId: unitIds[0] },
    });
    expect(visitor.status).toBe(201);
    const pack = await c.call(`/api/condos/${condoId}/packages`, {
      method: "POST",
      body: { unitId: unitIds[0], description: "Caixa" },
    });
    expect(pack.status).toBe(201);

    const gate = (await c.call(`/api/condos/${condoId}/gate`)).data as Json;
    expect(pick<{ unitLabel: string }[]>(gate, "visitors")[0].unitLabel).toBe(
      "11",
    );
    expect(pick<{ unitLabel: string }[]>(gate, "packages")[0].unitLabel).toBe(
      "11",
    );
    const tickets = pick<{ unitLabel: string; photo: string }[]>(
      (await c.call(`/api/condos/${condoId}/tickets`)).data,
      "tickets",
    );
    expect(tickets[0]).toMatchObject({ unitLabel: "11", photo: PHOTO });

    const assembly = await c.call(`/api/condos/${condoId}/assemblies`, {
      method: "POST",
      body: { title: "AGO", heldOn: "2099-01-10", items: ["Contas"] },
    });
    const asm = pick<{ id: string; items: { id: string }[] }>(
      assembly.data,
      "assembly",
    );
    await c.call(`/api/assemblies/${asm.id}/status`, {
      method: "POST",
      body: { status: "open" },
    });
    // O voto aceita a unidade criada agora e pesa pela fração dela.
    const voted = await c.call(
      `/api/assemblies/${asm.id}/items/${asm.items[0].id}/vote`,
      { method: "POST", body: { unitId: unitIds[1], choice: "yes" } },
    );
    const tally = pick<{ items: { tally: { yesPpm: number } }[] }>(
      voted.data,
      "assembly",
    ).items[0].tally;
    expect(tally.yesPpm).toBe(600000);
  });

  it("taxa → cobrança parcial → recibo → inadimplência → prestação", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await buildCondo(c);
    const month = todaySP().slice(0, 7);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: "2026-01", totalCents: 100000 },
    });
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: month, totalCents: 100000 },
    });
    const fees = pick<
      {
        id: string;
        amountCents: number;
        competence: string;
        overdue: boolean;
      }[]
    >((await c.call(`/api/condos/${condoId}/fees`)).data, "fees");
    const january = fees.find(
      (f) => f.competence === "2026-01" && f.amountCents === 60000,
    );
    expect(january?.overdue).toBe(true);

    const del = (await c.call(`/api/condos/${condoId}/delinquency`))
      .data as Json;
    expect(pick<unknown[]>(del, "units")).toHaveLength(2);

    const partial = await c.call(`/api/fees/${january?.id}/charge`, {
      method: "POST",
      body: { provider: "pix", amountCents: 20000 },
    });
    expect(partial.status).toBe(201);
    expect(pick<{ pixCode: string }>(partial.data, "charge").pixCode).toContain(
      "BR.GOV.BCB.PIX",
    );

    const manual = await c.call(`/api/fees/${january?.id}/payments`, {
      method: "POST",
      body: { amountCents: 20000, method: "pix-manual" },
    });
    expect(manual.status).toBe(200);
    expect(
      pick<{ paidCents: number; status: string }>(manual.data, "fee"),
    ).toMatchObject({ paidCents: 20000, status: "open" });

    const history = (await c.call(`/api/fees/${january?.id}/charges`))
      .data as Json;
    const payment = pick<{ id: string }[]>(history, "payments")[0];
    const receipt = pick<{
      amountCents: number;
      condoName: string;
      unitLabel: string;
      competence: string;
      feePaidCents: number;
      feeRemainingCents: number;
    }>((await c.call(`/api/payments/${payment.id}/receipt`)).data, "receipt");
    expect(receipt).toMatchObject({
      amountCents: 20000,
      condoName: "Edifício Fluxo",
      unitLabel: "12",
      competence: "2026-01",
      feePaidCents: 20000,
    });
    expect(receipt.feeRemainingCents).toBeGreaterThan(40000);

    // Recebimento alimenta a prestação do mês em que foi pago.
    const report = (
      await c.call(`/api/condos/${condoId}/report?month=${month}`)
    ).data as Json;
    expect(report.feesReceivedCents as unknown as number).toBe(20000);
    await c.call(`/api/condos/${condoId}/ledger`, {
      method: "POST",
      body: {
        kind: "expense",
        category: "Limpeza",
        description: "Equipe",
        amountCents: 5000,
        entryDate: `${month}-02`,
      },
    });
    const after = (await c.call(`/api/condos/${condoId}/report?month=${month}`))
      .data as Json;
    expect(after.monthBalanceCents as unknown as number).toBe(15000);

    const dash = (await c.call("/api/dashboard")).data as Json;
    expect(dash.overdueCount as unknown as number).toBeGreaterThanOrEqual(1);
  });

  it("ocorrência e assembleia: cancelar e remarcar sem quebrar contadores", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const { condoId } = await buildCondo(c);
    const ticket = pick<{ id: string }>(
      (
        await c.call(`/api/condos/${condoId}/tickets`, {
          method: "POST",
          body: { title: "Portão" },
        })
      ).data,
      "id",
    ) as unknown as string;
    expect(
      (await c.call("/api/dashboard")).data.ticketsOpen as unknown as number,
    ).toBe(1);
    const cancelled = await c.call(`/api/tickets/${ticket}/status`, {
      method: "POST",
      body: { status: "cancelled" },
    });
    expect(cancelled.status).toBe(200);
    expect(
      (await c.call("/api/dashboard")).data.ticketsOpen as unknown as number,
    ).toBe(0);

    const asm = pick<{ id: string }>(
      (
        await c.call(`/api/condos/${condoId}/assemblies`, {
          method: "POST",
          body: { title: "AGE", heldOn: "2099-03-01", items: ["Reforma"] },
        })
      ).data,
      "assembly",
    );
    const moved = await c.call(`/api/assemblies/${asm.id}`, {
      method: "PUT",
      body: { title: "AGE remarcada", heldOn: "2099-04-02", location: "Hall" },
    });
    expect(moved.status).toBe(200);
    expect(
      pick<{ heldOn: string; title: string }>(moved.data, "assembly"),
    ).toMatchObject({ heldOn: "2099-04-02", title: "AGE remarcada" });
    expect(
      (await c.call("/api/dashboard")).data.nextAssembly as unknown as {
        heldOn: string;
      },
    ).toMatchObject({ heldOn: "2099-04-02" });

    await c.call(`/api/assemblies/${asm.id}/status`, {
      method: "POST",
      body: { status: "cancelled" },
    });
    expect(
      (await c.call("/api/dashboard")).data.nextAssembly as unknown,
    ).toBeNull();
    const reopen = await c.call(`/api/assemblies/${asm.id}/status`, {
      method: "POST",
      body: { status: "open" },
    });
    expect(reopen.status).toBe(409);
    const resched = await c.call(`/api/assemblies/${asm.id}`, {
      method: "PUT",
      body: { title: "x", heldOn: "2099-05-01" },
    });
    expect(resched.status).toBe(409);
    const minutes = await c.call(`/api/assemblies/${asm.id}/minutes/generate`, {
      method: "POST",
    });
    expect(minutes.status).toBe(409);
  });

  it("isolamento: outra conta não vê recibo, unidade nem assembleia", async () => {
    const { app } = makeApp();
    const a = await register(app, "a@exemplo.com");
    const b = await register(app, "b@exemplo.com");
    const { condoId } = await buildCondo(a);
    await a.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: todaySP().slice(0, 7), totalCents: 100000 },
    });
    const fee = pick<{ id: string }[]>(
      (await a.call(`/api/condos/${condoId}/fees`)).data,
      "fees",
    )[0];
    await a.call(`/api/fees/${fee.id}/payments`, {
      method: "POST",
      body: { amountCents: 100 },
    });
    const pay = pick<{ id: string }[]>(
      (await a.call(`/api/fees/${fee.id}/charges`)).data,
      "payments",
    )[0];
    expect((await b.call(`/api/payments/${pay.id}/receipt`)).status).toBe(404);
    expect((await b.call(`/api/condos/${condoId}/fees`)).status).toBe(404);
    expect(
      (await b.call(`/api/assemblies/x`, { method: "PUT", body: {} })).status,
    ).toBe(404);
  });
});
