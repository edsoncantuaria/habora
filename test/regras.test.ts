import { describe, expect, it } from "vitest";
import { isDate } from "../src/util.js";
import { toCsv } from "../web/src/lib/csv.js";
import {
  isBrDate,
  isValidTaxId,
  maskMoney,
  maskPhone,
  maskTaxId,
  shiftMonth,
  telHref,
} from "../web/src/lib/masks.js";
import { makeApp, register, seedCondo } from "./helpers.js";

describe("máscaras", () => {
  it("telefone BR, inclusive colado com +55", () => {
    expect(maskPhone("21988881111")).toBe("(21) 98888-1111");
    expect(maskPhone("+55 21 98888-1111")).toBe("(21) 98888-1111");
    expect(maskPhone("2133334444")).toBe("(21) 3333-4444");
    expect(maskPhone("+351 912 345 678")).toBe("+351 912 345 678");
    expect(telHref("(21) 98888-1111")).toBe("tel:+5521988881111");
  });
  it("CPF e CNPJ com dígito verificador", () => {
    expect(maskTaxId("52998224725")).toBe("529.982.247-25");
    expect(isValidTaxId("529.982.247-25")).toBe(true);
    expect(isValidTaxId("529.982.247-24")).toBe(false);
    expect(isValidTaxId("11.222.333/0001-81")).toBe(true);
    expect(isValidTaxId("11.111.111/1111-11")).toBe(false);
    expect(isValidTaxId("AB123456")).toBe(true);
  });
  it("valor em reais sem multiplicar o que foi digitado", () => {
    expect(maskMoney("4000,5")).toBe("4.000,5");
    expect(maskMoney("1234.56")).toBe("1.234,56");
    expect(maskMoney("1.23")).toBe("123");
    expect(maskMoney("12.")).toBe("12,");
  });
  it("datas e meses", () => {
    expect(isBrDate("29/02/2028")).toBe(true);
    expect(isBrDate("31/02/2026")).toBe(false);
    expect(isDate("2026-02-31")).toBe(false);
    expect(shiftMonth("01/2026", -1)).toBe("12/2025");
  });
  it("CSV escapa separador e neutraliza fórmula", () => {
    expect(toCsv([["a;b", "=1+1"]])).toBe('"a;b";\'=1+1');
  });
});

describe("cadastros", () => {
  it("remove a foto quando pedido e mantém quando não enviada", async () => {
    const c = await register(makeApp().app);
    const photo = "data:image/png;base64,AAAA";
    const base = { name: "Aurora", dueDay: 10 };
    const created = await c.call("/api/condos", {
      method: "POST",
      body: { ...base, photo },
    });
    const id = (created.data as { condo: { id: string } }).condo.id;
    const put = async (body: object) => {
      const res = await c.call(`/api/condos/${id}`, { method: "PUT", body });
      return (res.data as { condo: { photo: string } }).condo.photo;
    };
    expect(await put(base)).toBe(photo);
    expect(await put({ ...base, photo: "" })).toBe("");
  });

  it("apaga unidade que só tem taxa cancelada", async () => {
    const c = await register(makeApp().app);
    const { condoId, units } = await seedCondo(c);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: "2026-01", totalCents: 100000 },
    });
    const blocked = await c.call(`/api/units/${units[0]}`, {
      method: "DELETE",
    });
    expect(blocked.status).toBe(409);
    const list = await c.call(`/api/condos/${condoId}/fees`);
    const fees = (list.data as { fees: { id: string; unitId: string }[] }).fees;
    const fee = fees.find((f) => f.unitId === units[0]);
    await c.call(`/api/fees/${fee?.id}/cancel`, { method: "POST" });
    const removed = await c.call(`/api/units/${units[0]}`, {
      method: "DELETE",
    });
    expect(removed.status).toBe(200);
  });

  it("edita ocorrência, lançamento e pauta, sem cruzar contas", async () => {
    const { app } = makeApp();
    const c = await register(app);
    const other = await register(app, "outra@exemplo.com");
    const { condoId } = await seedCondo(c);
    const post = async (path: string, body: object) => {
      const res = await c.call(path, { method: "POST", body });
      expect(res.status).toBe(201);
      return res.data as { id: string; assembly: { id: string } };
    };
    const ticket = await post(`/api/condos/${condoId}/tickets`, {
      title: "Portão",
    });
    const entry = await post(`/api/condos/${condoId}/ledger`, {
      description: "Limpeza",
      amountCents: 100,
      entryDate: "2026-01-10",
    });
    const { assembly } = await post(`/api/condos/${condoId}/assemblies`, {
      title: "AGO",
      heldOn: "2099-01-10",
      items: ["Contas"],
    });
    for (const [path, body] of [
      [`/api/tickets/${ticket.id}`, { title: "Portão social" }],
      [
        `/api/ledger/${entry.id}`,
        { description: "Jardim", amountCents: 200, entryDate: "2026-01-11" },
      ],
      [
        `/api/assemblies/${assembly.id}`,
        { title: "AGO", heldOn: "2099-01-11", items: ["Contas", "Obras"] },
      ],
    ] as const) {
      expect((await c.call(path, { method: "PUT", body })).status).toBe(200);
      expect((await other.call(path, { method: "PUT", body })).status).toBe(
        404,
      );
    }
  });
});

describe("início e inadimplência", () => {
  it("vencidas vêm por condomínio e batem com a lista de cada um", async () => {
    const c = await register(makeApp().app);
    const { condoId } = await seedCondo(c);
    await c.call(`/api/condos/${condoId}/fees/generate`, {
      method: "POST",
      body: { competence: "2026-01", totalCents: 100000 },
    });
    const dash = (await c.call("/api/dashboard")).data as unknown as {
      overdueCount: number;
      overdueByCondo: { condoId: string; count: number }[];
    };
    const late = (await c.call(`/api/condos/${condoId}/delinquency`))
      .data as unknown as { units: { fees: number }[] };
    const listed = late.units.reduce((acc, unit) => acc + unit.fees, 0);
    expect(dash.overdueByCondo).toMatchObject([{ condoId, count: listed }]);
    expect(dash.overdueCount).toBe(listed);
  });

  it("avisos por condomínio contam o mesmo que a lista de destino", async () => {
    const { app, db } = makeApp();
    const c = await register(app);
    // O plano de entrada aceita um condomínio só.
    db.run("UPDATE companies SET plan = 'profissional'");
    const first = await seedCondo(c);
    const second = await seedCondo(c);
    const post = async (path: string, body?: object) => {
      const res = await c.call(path, { method: "POST", body });
      expect(res.status).toBeLessThan(300);
      return res.data as { id: string };
    };
    for (const [{ condoId, units }, total] of [
      [first, 2],
      [second, 1],
    ] as const) {
      const base = `/api/condos/${condoId}`;
      for (let i = 0; i < total; i += 1) {
        await post(`${base}/tickets`, { title: "Portão" });
        await post(`${base}/packages`, {
          unitId: units[0],
          description: "Caixa",
        });
        await post(`${base}/visitors`, { name: "Rui" });
      }
      const done = await post(`${base}/tickets`, { title: "Lâmpada" });
      await post(`/api/tickets/${done.id}/status`, { status: "resolved" });
    }
    type Rows = { condoId: string; count: number }[];
    const dash = (await c.call("/api/dashboard")).data as unknown as Record<
      "ticketsByCondo" | "packagesByCondo" | "visitorsByCondo",
      Rows
    >;
    const expected = [
      { condoId: first.condoId, count: 2 },
      { condoId: second.condoId, count: 1 },
    ];
    expect(dash.ticketsByCondo).toMatchObject(expected);
    expect(dash.packagesByCondo).toMatchObject(expected);
    expect(dash.visitorsByCondo).toMatchObject(expected);
    for (const { condoId, count } of expected) {
      const { tickets } = (await c.call(`/api/condos/${condoId}/tickets`))
        .data as unknown as { tickets: { status: string }[] };
      expect(tickets.filter((tk) => tk.status === "open")).toHaveLength(count);
      const gate = (await c.call(`/api/condos/${condoId}/gate`))
        .data as unknown as {
        packages: { deliveredAt: string }[];
        visitors: { exitedAt: string }[];
      };
      expect(gate.packages.filter((p) => !p.deliveredAt)).toHaveLength(count);
      expect(gate.visitors.filter((v) => !v.exitedAt)).toHaveLength(count);
    }
  });
});
