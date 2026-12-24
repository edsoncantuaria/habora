import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";

/** O plano de entrada aceita um condomínio só; sem gateway, troca no banco do teste. */
function upgrade(companyName: string) {
  const db = new DatabaseSync("/tmp/habora-e2e.db");
  db.prepare("UPDATE companies SET plan = 'profissional' WHERE name = ?").run(
    companyName,
  );
  db.close();
}

/** Cria dois condomínios com pendências diferentes, pela própria sessão. */
async function seed(page: Page) {
  const post = async (path: string, data: object) => {
    const res = await page.request.post(path, { data });
    expect(res.ok()).toBe(true);
    return res.json();
  };
  await post("/api/auth/register", {
    name: "Edson Exemplo",
    email: `avisos-${Date.now()}@exemplo.com`,
    password: "senha-forte-1",
    companyName: "Administradora Avisos",
  });
  upgrade("Administradora Avisos");
  for (const [name, total] of [
    ["Edifício Alfa", 2],
    ["Edifício Beta", 1],
  ] as const) {
    const { condo } = await post("/api/condos", { name, dueDay: 10 });
    const base = `/api/condos/${condo.id}`;
    const { unit } = await post(`${base}/units`, {
      label: "101",
      fractionPpm: 1000000,
    });
    for (let i = 1; i <= total; i += 1) {
      await post(`${base}/tickets`, { title: `Chamado ${name} ${i}` });
      await post(`${base}/packages`, {
        unitId: unit.id,
        description: `Caixa ${name} ${i}`,
      });
      await post(`${base}/visitors`, { name: `Visita ${name} ${i}` });
    }
  }
}

test("cada aviso abre, no condomínio dele, a lista que foi contada", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/");
  const home = page
    .locator(".tabs")
    .getByRole("button", { name: "Início", exact: true });
  const chip = (name: string) =>
    page.locator(".exception-chip", { hasText: name });
  const rows = page.locator(".page tbody tr");

  for (const [notice, prefix] of [
    ["Ocorrências abertas", "Chamado"],
    ["Encomendas esperando", "Caixa"],
    ["Visitantes dentro", "Visita"],
  ] as const) {
    for (const [condo, total] of [
      ["Edifício Beta", 1],
      ["Edifício Alfa", 2],
    ] as const) {
      await home.click();
      await chip(`${notice} · ${condo} · ${total}`).click();
      await expect(rows).toHaveCount(total);
      await expect(rows.first()).toContainText(`${prefix} ${condo}`);
    }
  }

  // Início: uma linha por condomínio, cada uma abre o condomínio certo.
  await home.click();
  await page
    .locator(".exception-chip", {
      hasText: "Ocorrências abertas · Edifício Beta",
    })
    .click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Chamado Edifício Beta");
});
