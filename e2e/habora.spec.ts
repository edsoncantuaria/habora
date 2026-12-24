import { expect, test } from "@playwright/test";

const email = `e2e-${Date.now()}@exemplo.com`;

test("fluxo completo: conta, condomínio, taxa, cobrança, assembleia, portaria e contas", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /fechamento do mês/i }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Começar pelo condomínio" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page
    .getByLabel("Nome da administradora")
    .fill("Administradora Exemplo");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByRole("button", { name: "Condomínios" }).first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Condomínios" }).first().click();
  await page.getByRole("button", { name: "Novo condomínio" }).first().click();
  await page.getByLabel("Nome do condomínio").fill("Residencial Aurora");
  await page.getByLabel("Endereço").fill("Rua das Palmeiras, 100");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("heading", { name: "Residencial Aurora" }),
  ).toBeVisible();

  for (const [label, fraction] of [
    ["101", "25"],
    ["102", "25"],
    ["201", "50"],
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

  await page.getByRole("tab", { name: "Moradores" }).click();
  await page.getByRole("button", { name: "Novo morador" }).first().click();
  await page.getByLabel("Nome do morador").fill("Marina Duarte");
  await page.getByLabel("Telefone").fill("21 98888-1111");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Marina Duarte")).toBeVisible();

  await page.getByRole("button", { name: "Cobranças" }).first().click();
  await page
    .getByRole("button", { name: "Gerar taxas do mês" })
    .first()
    .click();
  await page.getByLabel("Orçamento do mês (R$)").fill("4.000,00");
  await page.getByRole("button", { name: "Gerar pelo rateio" }).click();
  await expect(page.getByText("R$ 1.000,00").first()).toBeVisible();
  await expect(page.getByText("R$ 2.000,00").first()).toBeVisible();

  await page
    .getByRole("button", { name: "Cobrar", exact: true })
    .first()
    .click();
  await page.getByLabel("Valor agora (R$)").fill("500,00");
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
  await page.getByRole("button", { name: "Confirmar recebimento" }).click();
  await expect(page.getByText("Paga").first()).toBeVisible();

  await page.getByRole("button", { name: "Assembleias" }).first().click();
  await page.getByRole("button", { name: "Nova assembleia" }).click();
  await page.getByLabel("Título da assembleia").fill("Assembleia ordinária");
  await page.getByLabel("Local").fill("Salão de festas");
  await page
    .getByLabel("Pauta (um item por linha)")
    .fill("Aprovar o orçamento\nTrocar a portaria");
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("button", { name: "Abrir votação" }).click();
  await page.getByRole("button", { name: "Sim", exact: true }).first().click();
  await expect(page.getByText(/Sim: 1/)).toBeVisible();
  await page.getByRole("button", { name: "Gerar ata e encerrar" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Gerar ata e encerrar" })
    .click();
  await expect(page.getByText(/Ata da assembleia/)).toBeVisible();

  await page.getByRole("button", { name: "Ocorrências" }).first().click();
  await page.getByRole("button", { name: "Nova ocorrência" }).click();
  await page.getByLabel("Título da ocorrência").fill("Vazamento na garagem");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Vazamento na garagem")).toBeVisible();
  await page.getByRole("button", { name: "Resolver" }).click();
  await expect(page.getByText("Resolvida")).toBeVisible();

  await page.getByRole("button", { name: "Portaria" }).first().click();
  await page
    .getByRole("button", { name: "Registrar visitante" })
    .first()
    .click();
  await page.getByLabel("Nome do visitante").fill("Carlos Entregador");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Carlos Entregador")).toBeVisible();
  await page.getByRole("tab", { name: "Encomendas" }).click();
  await page
    .getByRole("button", { name: "Registrar encomenda" })
    .first()
    .click();
  await page.getByLabel("Descrição da encomenda").fill("Caixa média");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Caixa média")).toBeVisible();
  await page.getByRole("button", { name: "Entregar" }).click();
  await expect(page.getByText("Entregue", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Contas" }).first().click();
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  await page.getByLabel("Categoria").fill("Limpeza");
  await page.getByLabel("Descrição", { exact: true }).fill("Equipe de limpeza");
  await page.getByLabel("Valor (R$)").fill("300,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Equipe de limpeza")).toBeVisible();
  await expect(page.getByText("Prestação de contas")).toBeVisible();

  await page.getByRole("button", { name: "Início" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Hoje no condomínio" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("complementary")
      .getByRole("button", { name: "Ver taxas do mês" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Plano" }).first().click();
  await expect(page.getByText("Profissional").first()).toBeVisible();
});

test("larguras sem rolagem horizontal e sem UI nativa visível", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [390, 768, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, `largura ${width}`).toBeLessThanOrEqual(0);
  }
  const nativeSelects = await page.locator("select:visible").count();
  expect(nativeSelects).toBe(0);
});

test("destrutivas pedem confirmação: excluir unidade e cancelar taxa", async ({
  page,
}) => {
  const email2 = `e2e-destr-${Date.now()}@exemplo.com`;
  await page.goto("/");
  await page
    .getByRole("button", { name: "Começar pelo condomínio" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page
    .getByLabel("Nome da administradora")
    .fill("Administradora Exemplo");
  await page.getByLabel("E-mail").fill(email2);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByRole("button", { name: "Condomínios" }).first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Condomínios" }).first().click();
  await page.getByRole("button", { name: "Novo condomínio" }).first().click();
  await page.getByLabel("Nome do condomínio").fill("Residencial Beta");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("heading", { name: "Residencial Beta" }),
  ).toBeVisible();

  // Soma das frações fora de 100% vira badge de aviso clicável.
  await page.getByRole("button", { name: "Nova unidade" }).first().click();
  await page.getByLabel("Número da unidade").fill("101");
  await page.getByLabel("Fração ideal (%)").fill("25");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("button", { name: /Soma das frações.*25%/ }),
  ).toBeVisible();

  // Excluir unidade pede confirmação no modal.
  await page.getByRole("button", { name: "Apagar" }).last().click();
  await expect(
    page.getByText("Apagar esta unidade e os moradores vinculados?"),
  ).toBeVisible();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Apagar" })
    .click();
  await expect(
    page.getByRole("cell", { name: "101", exact: true }),
  ).toHaveCount(0);

  // Cancelar taxa pede confirmação no modal.
  await page.getByRole("button", { name: "Nova unidade" }).first().click();
  await page.getByLabel("Número da unidade").fill("101");
  await page.getByLabel("Fração ideal (%)").fill("100");
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("button", { name: "Cobranças" }).first().click();
  await page
    .getByRole("button", { name: "Gerar taxas do mês" })
    .first()
    .click();
  await page.getByLabel("Orçamento do mês (R$)").fill("1.000,00");
  await page.getByRole("button", { name: "Gerar pelo rateio" }).click();
  await expect(
    page.getByRole("button", { name: "Cobrar", exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).first().click();
  await page.getByRole("button", { name: "Cancelar taxa" }).click();
  await expect(page.getByText("Cancelar esta taxa?")).toBeVisible();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar taxa" })
    .click();
  await expect(
    page.getByRole("button", { name: "Cobrar", exact: true }),
  ).toHaveCount(0);
});
