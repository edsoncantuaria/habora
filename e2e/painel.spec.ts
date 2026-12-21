import { expect, test, type Page } from "@playwright/test";

const SIDE_TOGGLE = "Recolher ou expandir o painel";

async function enter(page: Page, condoName: string) {
  await page.goto("/");
  await page.getByLabel("Nome do condomínio").fill(condoName);
  await page
    .getByRole("button", { name: "Começar pelo condomínio" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page.getByLabel("Nome da administradora").fill("Administradora Painel");
  await page.getByLabel("E-mail").fill(`painel-${Date.now()}@exemplo.com`);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { name: condoName })).toBeVisible();
}

async function sideWidth(page: Page): Promise<number> {
  const box = await page.locator(".panel-side").boundingBox();
  return Math.round(box?.width ?? 0);
}

test("sidebar sem contadores e widget só com pontos de exceção", async ({
  page,
}) => {
  await enter(page, "Residencial Painel");
  await page.getByRole("button", { name: "Ocorrências" }).first().click();
  await page.getByRole("button", { name: "Nova ocorrência" }).first().click();
  await page.getByLabel("Título da ocorrência").fill("Vazamento na garagem");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Vazamento na garagem")).toBeVisible();

  const widgetRow = page.locator(".side-widget .widget-row").first();
  await expect(widgetRow).toBeVisible();
  await expect(widgetRow).toHaveAccessibleName("Ocorrências abertas");
  await expect(widgetRow).not.toContainText(/\d/);
  await expect(page.locator(".panel-side .nav-count")).toHaveCount(0);
  await expect(page.locator(".panel-side .nav-item")).toHaveCount(8);
  for (const item of await page.locator(".panel-side .nav-item").all())
    await expect(item).not.toContainText(/\d/);

  await page.getByRole("button", { name: "Cobranças" }).first().click();
  await expect(
    page.locator(".panel-side .nav-item[aria-current='page']"),
  ).toHaveAccessibleName("Cobranças");
  await widgetRow.click();
  await expect(
    page.locator(".panel-side .nav-item[aria-current='page']"),
  ).toHaveAccessibleName("Ocorrências");
  await expect(page.locator("button[title], [role=tab][title]")).toHaveCount(0);
});

test("painel recolhe em coluna de ícones, navega, expande e persiste após reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enter(page, "Residencial Colapso");
  const toggle = page.getByRole("button", { name: SIDE_TOGGLE });
  const pageWidth = async () =>
    Math.round((await page.locator(".page").boundingBox())?.width ?? 0);

  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(await sideWidth(page)).toBe(224);
  const widthOpen = await pageWidth();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => sideWidth(page)).toBe(64);
  await expect.poll(() => pageWidth()).toBeGreaterThan(widthOpen + 100);
  expect(
    await page.evaluate(() => localStorage.getItem("habora-side-collapsed")),
  ).toBe("1");
  await expect(
    page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).resolves.toBeLessThanOrEqual(0);

  // ícone com tooltip próprio, nome acessível preservado, navegação funcionando
  const fees = page.getByRole("button", { name: "Cobranças" }).first();
  await fees.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Cobranças");
  await fees.click();
  await expect(fees).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  // foco por teclado também mostra o tooltip
  await page.getByRole("button", { name: "Ocorrências" }).first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tooltip")).toHaveText("Ocorrências");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: SIDE_TOGGLE })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect.poll(() => sideWidth(page)).toBe(64);

  await page.getByRole("button", { name: SIDE_TOGGLE }).click();
  await expect(page.getByRole("button", { name: SIDE_TOGGLE })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect.poll(() => sideWidth(page)).toBe(224);
  expect(
    await page.evaluate(() => localStorage.getItem("habora-side-collapsed")),
  ).toBe("0");

  // largura intermediária: sem estouro, conteúdo ganha a coluna liberada
  await page.setViewportSize({ width: 1024, height: 800 });
  const openAt1024 = await pageWidth();
  await page.getByRole("button", { name: SIDE_TOGGLE }).click();
  await expect.poll(() => sideWidth(page)).toBe(64);
  await expect.poll(() => pageWidth()).toBeGreaterThan(openAt1024 + 120);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
});
