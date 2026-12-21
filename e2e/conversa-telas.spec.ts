import { expect, test, type Page } from "@playwright/test";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const photo = { name: "foto.png", mimeType: "image/png", buffer: PNG };

async function register(page: Page, email: string, condoName: string) {
  await page.goto("/");
  await page.getByLabel("Nome do condomínio").fill(condoName);
  await page
    .getByRole("button", { name: "Começar pelo condomínio" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page.getByLabel("Nome da administradora").fill("Administradora Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
}

test("telas conversam: dado criado no fluxo aparece em taxa, recibo, ocorrência, assembleia e contas", async ({
  page,
}) => {
  await register(
    page,
    `fluxo-${Date.now()}@exemplo.com`,
    "Residencial Horizonte",
  );

  // O nome digitado na landing chega preenchido no cadastro do condomínio.
  const dialog = page.getByRole("dialog", { name: "Novo condomínio" });
  await expect(dialog.getByLabel("Nome do condomínio")).toHaveValue(
    "Residencial Horizonte",
  );
  await dialog.getByLabel("Endereço").fill("Av. Central, 10");
  await dialog.locator('input[type="file"]').setInputFiles(photo);
  await expect(dialog.locator(".photo-preview img")).toBeVisible();
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("heading", { name: "Residencial Horizonte" }),
  ).toBeVisible();
  // Trilho do prédio: o condomínio novo vira o contexto ativo, com a foto.
  const railCondo = page.getByRole("button", { name: "Residencial Horizonte" });
  await expect(railCondo.first()).toHaveAttribute("aria-pressed", "true");
  await expect(railCondo.first().locator("img")).toBeVisible();

  // Unidades: erro de duplicidade mantém o que foi digitado.
  for (const [label, fraction] of [
    ["101", "60"],
    ["102", "40"],
  ] as const) {
    await page.getByRole("button", { name: "Nova unidade" }).first().click();
    await page.getByLabel("Número da unidade").fill(label);
    await page.getByLabel("Bloco/torre").fill("A");
    await page.getByLabel("Fração ideal (%)").fill(fraction);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(
      page.getByRole("cell", { name: label, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Nova unidade" }).first().click();
  await page.getByLabel("Número da unidade").fill("101");
  await page.getByLabel("Bloco/torre").fill("A");
  await page.getByLabel("Fração ideal (%)").fill("10");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.locator(".toast.error")).toBeVisible();
  await expect(page.getByLabel("Número da unidade")).toHaveValue("101");
  await expect(page.getByLabel("Fração ideal (%)")).toHaveValue("10");
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Morador com foto aparece na lista.
  await page.getByRole("button", { name: "Moradores" }).click();
  await page.getByRole("button", { name: "Novo morador" }).first().click();
  await page.getByLabel("Nome do morador").fill("Lia Moura");
  await page.locator('[role="dialog"] input[type="file"]').setInputFiles(photo);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Lia Moura")).toBeVisible();
  await expect(page.locator("table img").first()).toBeVisible();

  // Taxa pelo rateio 60/40, cobrança Pix parcial e recebimento parcial.
  await page.getByRole("button", { name: "Cobranças" }).first().click();
  await page
    .getByRole("button", { name: "Gerar taxas do mês" })
    .first()
    .click();
  await page.getByLabel("Orçamento do mês (R$)").fill("5.000,00");
  await page.getByRole("button", { name: "Gerar pelo rateio" }).click();
  await expect(page.getByText("R$ 3.000,00").first()).toBeVisible();
  await expect(page.getByText("R$ 2.000,00").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Cobrar", exact: true })
    .first()
    .click();
  await page.getByLabel("Valor agora (R$)").fill("1.000,00");
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByLabel("Pix copia-e-cola")).toHaveValue(
    /BR\.GOV\.BCB\.PIX/,
  );
  await page.getByRole("button", { name: "Fechar" }).last().click();
  await page.getByRole("button", { name: "Mais ações" }).first().click();
  await page
    .getByRole("button", { name: "Registrar recebimento" })
    .first()
    .click();
  await page.getByLabel("Valor agora (R$)").fill("1.000,00");
  await page.getByRole("button", { name: "Confirmar recebimento" }).click();
  await expect(
    page.getByRole("button", { name: "Cobrar", exact: true }).first(),
  ).toBeVisible();

  // Vencimento dia 10 já passou: a inadimplência soma as duas unidades.
  await expect(page.getByRole("button", { name: /Vencido · 2/ })).toBeVisible();

  // Recibo do recebimento parcial: condomínio, pagador e valor.
  await page.getByRole("button", { name: "Mais ações" }).first().click();
  await page
    .getByRole("button", { name: "Cobranças e recebimentos" })
    .first()
    .click();
  await page.getByRole("button", { name: "Recibo" }).click();
  const receipt = page.getByRole("dialog", { name: "Recibo de recebimento" });
  await expect(receipt.getByText("Residencial Horizonte")).toBeVisible();
  await expect(receipt.getByText("Lia Moura")).toBeVisible();
  await expect(receipt.getByText("R$ 1.000,00").first()).toBeVisible();
  await expect(
    receipt.getByText("Saldo da taxa após este recebimento"),
  ).toBeVisible();
  await receipt.getByRole("button", { name: "Fechar" }).first().click();
  await page.getByRole("button", { name: "Fechar" }).last().click();

  // Ocorrência com foto: criar, aparece na exceção da sidebar, cancelar com confirmação.
  await page.getByRole("button", { name: "Ocorrências" }).first().click();
  await page.getByRole("button", { name: "Nova ocorrência" }).click();
  await page.getByLabel("Título da ocorrência").fill("Portão travado");
  await page.locator('[role="dialog"] input[type="file"]').setInputFiles(photo);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Portão travado")).toBeVisible();
  // Exceção acionável na sidebar, sem número: o ponto e o rótulo levam à tela.
  await expect(
    page.locator(".side-widget").getByRole("button", {
      name: "Ocorrências abertas",
    }),
  ).toBeVisible();
  await expect(page.locator(".panel-side .nav-count")).toHaveCount(0);
  await page.getByRole("button", { name: "Cancelar ocorrência" }).click();
  await expect(page.getByText("Cancelar esta ocorrência?")).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancelar ocorrência" })
    .click();
  await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
  await expect(
    page.locator(".side-widget").getByRole("button", {
      name: "Ocorrências abertas",
    }),
  ).toHaveCount(0);

  // Assembleia: criar, remarcar, cancelar.
  await page.getByRole("button", { name: "Assembleias" }).first().click();
  await page.getByRole("button", { name: "Nova assembleia" }).click();
  await page.getByLabel("Título da assembleia").fill("AGO 2099");
  await page.getByLabel("Data (DD/MM/AAAA)").fill("20/12/2099");
  await page.getByLabel("Pauta (um item por linha)").fill("Contas do ano");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("20/12/2099").first()).toBeVisible();
  await page.getByRole("button", { name: "Remarcar", exact: true }).click();
  await page.getByLabel("Data (DD/MM/AAAA)").fill("21/12/2099");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("21/12/2099").first()).toBeVisible();
  await page.getByRole("button", { name: "Cancelar assembleia" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancelar assembleia" })
    .click();
  await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir votação" })).toHaveCount(
    0,
  );

  // Portaria usa a unidade criada.
  await page.getByRole("button", { name: "Portaria" }).first().click();
  await page.getByRole("button", { name: "Registrar", exact: true }).click();
  await page
    .getByRole("button", { name: "Registrar encomenda" })
    .first()
    .click();
  await page.getByLabel("Descrição da encomenda").fill("Envelope");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Envelope")).toBeVisible();
  await page.getByRole("button", { name: "Entregar" }).click();

  // Prestação de contas reflete o recebimento parcial.
  await page.getByRole("button", { name: "Contas" }).first().click();
  await expect(page.getByText("Taxas recebidas")).toBeVisible();
  await expect(page.getByText("R$ 1.000,00").first()).toBeVisible();

  // Persistência: recarregar mantém a sessão e o condomínio ativo.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Residencial Horizonte" }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Conta", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(
    page.getByRole("heading", { name: /fechamento do mês/i }),
  ).toBeVisible();
});

test("celular 390: tarefas principais no menu inferior", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, `mobile-${Date.now()}@exemplo.com`, "Torre Norte");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Torre Norte" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nova unidade" }).first().click();
  await page.getByLabel("Número da unidade").fill("11");
  await page.getByLabel("Fração ideal (%)").fill("100");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("cell", { name: "11", exact: true }),
  ).toBeVisible();

  await page
    .locator(".bottom-bar")
    .getByRole("button", { name: "Cobranças" })
    .click();
  await page
    .getByRole("button", { name: "Gerar taxas do mês" })
    .first()
    .click();
  await page.getByLabel("Orçamento do mês (R$)").fill("900,00");
  await page.getByRole("button", { name: "Gerar pelo rateio" }).click();
  await expect(page.getByText("R$ 900,00").first()).toBeVisible();

  await page
    .locator(".bottom-bar")
    .getByRole("button", { name: "Mais" })
    .click();
  await page
    .locator(".more-sheet")
    .getByRole("button", { name: "Ocorrências" })
    .click();
  await page.getByRole("button", { name: "Nova ocorrência" }).click();
  await page.getByLabel("Título da ocorrência").fill("Lâmpada");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Lâmpada")).toBeVisible();

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
