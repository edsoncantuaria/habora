import { expect, test } from "@playwright/test";

test.describe("landing com movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });

  test("estática: palavra fixa, atos empilhados em fluxo normal", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".rotor-word.on")).toHaveText("taxa.");
    await page.waitForTimeout(3200);
    await expect(page.locator(".rotor-word.on")).toHaveText("taxa.");
    const position = await page
      .locator(".act")
      .first()
      .evaluate((el) => getComputedStyle(el).position);
    expect(position).toBe("relative");
  });

  test("prova do rateio: unidade paga muda saldo e orçamento reparte pela fração", async ({
    page,
  }) => {
    await page.goto("/");
    const proof = page.getByLabel("Rateio do mês").first();
    await expect(proof.getByText("R$ 5.600,00").first()).toBeVisible();
    await proof.getByRole("button", { name: /^B101 · Em aberto/ }).click();
    await expect(proof.getByText("R$ 8.200,00").first()).toBeVisible();
    await proof.getByRole("button", { name: /^B101 · Paga/ }).click();
    await expect(proof.getByText("R$ 5.600,00").first()).toBeVisible();

    const budget = proof.getByLabel("Orçamento do mês");
    await budget.fill("10.000,00");
    await expect(
      proof.getByRole("button", { name: /^A101 · Paga · R\$ 1\.400,00/ }),
    ).toBeVisible();
    await expect(proof.getByText("R$ 2.800,00").first()).toBeVisible();
  });
});

test("landing em 3 idiomas troca o hero e os atos", async ({ page }) => {
  await page.goto("/");
  for (const [code, heading, act] of [
    ["EN", /month-end starts with the/i, "Billing with partial payment"],
    ["ES", /cierre del mes del condominio/i, "Cobro con pago parcial"],
    ["PT", /fechamento do mês/i, "Cobrança com pagamento parcial"],
  ] as const) {
    await page
      .getByRole("button", { name: /^Idioma|^Language|^Idioma/ })
      .first()
      .click();
    await page
      .getByRole("option", {
        name: new RegExp(
          `^${code === "PT" ? "Português" : code === "EN" ? "English" : "Español"}`,
        ),
      })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByRole("heading", { name: act })).toBeVisible();
  }
});
