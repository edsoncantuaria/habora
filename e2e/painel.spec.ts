import { DatabaseSync } from "node:sqlite";
import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, condoName: string) {
  await page.goto("/");
  await page.getByLabel("Nome do condomínio").fill(condoName);
  await page
    .getByRole("button", { name: "Abrir administradora" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page.getByLabel("Nome da administradora").fill("Administradora Painel");
  await page.getByLabel("E-mail").fill(`painel-${Date.now()}@exemplo.com`);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByRole("dialog", { name: "Novo condomínio" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { name: condoName })).toBeVisible();
}

const tab = (page: Page, name: string) =>
  page.locator(".tabs").getByRole("button", { name, exact: true });

test("casco antigo: barra bordô, 8 abas sem contadores e exceções no Início", async ({
  page,
}) => {
  await enter(page, "Residencial Painel");
  const top = await page.locator(".topbar").evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      background: style.backgroundColor,
      border: style.borderBottomColor,
      width: style.borderBottomWidth,
    };
  });
  expect(top.background).toBe("rgb(94, 11, 36)");
  expect(top.border).toBe("rgb(242, 176, 78)");
  expect(top.width).toBe("3px");
  await expect(page.locator(".topbar .brand")).toContainText("Habora");
  await expect(page.locator(".topbar .brand")).toContainText(
    "Administradora Painel",
  );
  await expect(page.locator(".tabs .tab")).toHaveCount(8);
  for (const item of await page.locator(".tabs .tab").all())
    await expect(item).not.toContainText(/\d/);
  await expect(page.locator(".nav-count")).toHaveCount(0);

  await tab(page, "Ocorrências").click();
  await expect(tab(page, "Ocorrências")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("button", { name: "Nova ocorrência" }).first().click();
  await page.getByLabel("Título da ocorrência").fill("Vazamento na garagem");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Vazamento na garagem")).toBeVisible();

  await tab(page, "Início").click();
  const notice = page.locator(".exception-chip", {
    hasText: "Ocorrências abertas",
  });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("1");
  await notice.click();
  await expect(tab(page, "Ocorrências")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("Vazamento na garagem")).toBeVisible();
  await expect(page.locator("button[title], [role=tab][title]")).toHaveCount(0);
});

test("topo troca condomínio, idioma e conta; persiste e cabe no celular", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enter(page, "Residencial Alfa");
  // O plano de entrada aceita um condomínio só; libera o segundo no banco do teste.
  const db = new DatabaseSync("/tmp/habora-e2e.db");
  db.prepare("UPDATE companies SET plan = 'profissional' WHERE name = ?").run(
    "Administradora Painel",
  );
  db.close();
  const created = await page.request.post("/api/condos", {
    data: { name: "Residencial Beta", dueDay: 10 },
  });
  expect(created.ok()).toBe(true);
  await page.reload();
  const picker = page.locator(".topbar .picker-button");
  await expect(picker).toContainText("Residencial Alfa");

  await picker.click();
  await page.getByRole("option", { name: "Residencial Beta" }).click();
  await expect(picker).toContainText("Residencial Beta");
  await tab(page, "Condomínios").click();
  await expect(
    page.locator(".split .list-item[aria-current='true']"),
  ).toContainText("Residencial Beta");

  await page.reload();
  await expect(page.locator(".topbar .picker-button")).toContainText(
    "Residencial Beta",
  );

  // Menu da conta no topo fecha com Esc sem sair da tela.
  const account = page
    .locator(".topbar")
    .getByRole("button", { name: "Conta", exact: true });
  await account.click();
  await expect(page.getByRole("menuitem", { name: "Sair" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Sair" })).toHaveCount(0);

  // Seletor de idioma por bandeira no topo.
  await page.locator(".topbar .lang-btn").click();
  await page.getByRole("option", { name: "English (United States)" }).click();
  await expect(page.locator(".tabs")).toContainText("Home");
  await page.locator(".topbar .lang-btn").click();
  await page.getByRole("option", { name: "Português (Brasil)" }).click();
  await expect(page.locator(".tabs")).toContainText("Início");

  const overflow = async () =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1024, height: 800 });
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".tabs")).toBeHidden();
  const bottom = page.locator(".bottom-bar");
  await expect(bottom).toBeVisible();
  await bottom.getByRole("button", { name: "Mais" }).click();
  const sheet = page.locator(".more-sheet");
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  await sheet.getByRole("button", { name: "Ocorrências" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Nova ocorrência" }),
  ).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
