import { expect, test, type Page } from "@playwright/test";

async function enter(page: Page, email: string) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Abrir administradora" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page.getByLabel("Nome da administradora").fill("Administradora CTA");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page
      .getByRole("heading", { name: "Hoje no condomínio" })
      .or(page.getByText("Cadastre o primeiro condomínio para começar.")),
  ).toBeVisible();
}
const nav = (page: Page, name: string) =>
  page.locator(".tabs").getByRole("button", { name, exact: true });

test("lista vazia: cadastra a unidade por cima e já a seleciona", async ({
  page,
}) => {
  await enter(page, `cta-${Date.now()}@exemplo.com`);
  await page
    .getByRole("button", { name: "Cadastrar condomínio" })
    .last()
    .click();
  await page.getByLabel("Nome do condomínio").fill("Residencial CTA");
  await page.getByRole("button", { name: "Salvar" }).click();
  await nav(page, "Portaria").click();
  await page.getByRole("tab", { name: "Encomendas" }).click();
  await page
    .locator(".page-head")
    .getByRole("button", { name: "Registrar encomenda" })
    .click();

  const form = page.getByRole("dialog", { name: "Registrar encomenda" });
  await form.getByLabel("Descrição da encomenda").fill("Caixa pequena");
  await form.getByRole("button", { name: "Nova unidade" }).click();

  const unit = page.getByRole("dialog", { name: "Nova unidade" });
  await expect(unit).toBeVisible();
  // Esc fecha só a camada de cima; o que já foi digitado continua.
  await page.keyboard.press("Escape");
  await expect(unit).toHaveCount(0);
  await expect(form.getByLabel("Descrição da encomenda")).toHaveValue(
    "Caixa pequena",
  );

  await form.getByRole("button", { name: "Nova unidade" }).click();
  await unit.getByLabel("Número da unidade").fill("302");
  await unit.getByLabel("Fração ideal (%)").fill("100");
  await unit.getByRole("button", { name: "Salvar" }).click();
  await expect(unit).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Unidade" })).toHaveText("302");
  await expect(form.getByLabel("Descrição da encomenda")).toHaveValue(
    "Caixa pequena",
  );
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("cell", { name: "302" })).toBeVisible();
});

test("cadastro pelo botão do topo, sem formulário solto no rodapé", async ({
  page,
}) => {
  await enter(page, `topo-${Date.now()}@exemplo.com`);
  await page
    .getByRole("button", { name: "Cadastrar condomínio" })
    .last()
    .click();
  await page.getByLabel("Nome do condomínio").fill("Residencial Topo");
  await page.getByRole("button", { name: "Salvar" }).click();

  for (const [tab, button] of [
    ["Condomínios", "Novo condomínio"],
    ["Ocorrências", "Nova ocorrência"],
    ["Assembleias", "Nova assembleia"],
    ["Contas", "Novo lançamento"],
  ] as const) {
    await nav(page, tab).click();
    await expect(page.locator(".page form")).toHaveCount(0);
    await page
      .locator(".page-head")
      .getByRole("button", { name: button })
      .click();
    await expect(page.getByRole("dialog", { name: button })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await nav(page, "Plano").click();
  await page.getByRole("tab", { name: "Administradora" }).click();
  await expect(page.locator(".page form")).toHaveCount(0);
  await page.getByRole("button", { name: "Editar administradora" }).click();
  await page.getByLabel("Telefone").fill("+55 21 98888-1111");
  await expect(page.getByLabel("Telefone")).toHaveValue("(21) 98888-1111");
});

test("celular: menu abre dentro da tela e acima da barra inferior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await enter(page, `menu-${Date.now()}@exemplo.com`);
  await page
    .getByRole("button", { name: "Cadastrar condomínio" })
    .last()
    .click();
  await page.getByLabel("Nome do condomínio").fill("Torre Menu");
  await page.getByRole("button", { name: "Salvar" }).click();
  await page
    .locator(".bottom-bar")
    .getByRole("button", { name: "Mais" })
    .click();
  await page
    .locator(".more-sheet")
    .getByRole("button", { name: "Ocorrências" })
    .click();
  await page.locator(".page-head").getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Prioridade" }).click();
  const box = await page.locator(".picker-menu").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(640);
  await page.getByRole("option", { name: "Alta" }).click();
  await expect(dialog.getByRole("button", { name: "Prioridade" })).toHaveText(
    "Alta",
  );
});

test("falha de rede não desloga", async ({ page }) => {
  await enter(page, `rede-${Date.now()}@exemplo.com`);
  await page.route("**/api/me", (route) => route.abort());
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Tentar de novo" }),
  ).toBeVisible();
  await page.unroute("**/api/me");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(
    page.getByText("Cadastre o primeiro condomínio para começar."),
  ).toBeVisible();
});
