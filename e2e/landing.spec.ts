import { expect, test } from "@playwright/test";

test.describe("landing antiga do condomínio", () => {
  test.use({ reducedMotion: "reduce" });

  test("fachada: janelas alternam o estado e o recebido acompanha", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Fechamento do mês do condomínio sem planilha solta.",
    );
    const facade = page.locator(".facade");
    await expect(
      facade.getByRole("heading", { name: "Rateio do mês" }),
    ).toBeVisible();
    await expect(facade).toContainText(/demonstração/i);
    await expect(facade.locator(".facade-total b")).toHaveText("R$ 5.275,00");
    await expect(facade).toContainText("R$ 8.950,00");
    await expect(facade.locator(".window")).toHaveCount(12);
    await expect(facade.locator(".window.paid")).toHaveCount(7);
    await expect(facade.locator(".window.overdue")).toHaveCount(2);

    const window = facade.getByRole("button", { name: /^B · 302 · Paga/ });
    await window.click();
    await expect(
      facade.getByRole("button", { name: /^B · 302 · Em aberto/ }),
    ).toHaveClass(/open/);
    await expect(facade.locator(".facade-total b")).toHaveText("R$ 4.350,00");
    await facade.getByRole("button", { name: /^B · 302 · Em aberto/ }).click();
    await expect(
      facade.getByRole("button", { name: /^B · 302 · Vencida/ }),
    ).toHaveClass(/overdue/);
    await expect(facade.locator(".window.overdue")).toHaveCount(3);
    await facade.getByRole("button", { name: /^B · 302 · Vencida/ }).click();
    await expect(facade.locator(".facade-total b")).toHaveText("R$ 5.275,00");

    // Planos em linhas: três planos com preço âmbar e CTA.
    await expect(page.locator(".plan-line")).toHaveCount(3);
    await expect(page.locator(".plan-line").first()).toContainText("Essencial");
    await expect(page.locator(".plan-line").last()).toContainText(
      "Administradora",
    );
  });

  test("elevador percorre térreo, andares e cobertura", async ({ page }) => {
    await page.goto("/");
    const elevator = page.getByRole("tablist", {
      name: "Como funciona a Habora",
    });
    await expect(elevator.getByRole("tab")).toHaveCount(4);
    const first = elevator.getByRole("tab", { name: /1º andar/ });
    await expect(first).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".floor-panel h2")).toHaveText(
      "Cadastrar e ratear",
    );

    await elevator.getByRole("tab", { name: /2º andar/ }).click();
    await expect(page.locator(".floor-panel h2")).toHaveText(
      "Cobrar e acompanhar",
    );
    await expect(page.locator(".floor-panel")).toContainText(
      "Pix copia-e-cola",
    );
    await expect(
      elevator.getByRole("tab", { name: /2º andar/ }),
    ).toHaveAttribute("aria-selected", "true");

    await elevator.getByRole("tab", { name: /Térreo/ }).click();
    await expect(page.locator(".floor-panel h2")).toHaveText(
      "Registrar o dia a dia",
    );
    await elevator.getByRole("tab", { name: /Cobertura/ }).click();
    await expect(page.locator(".floor-panel h2")).toHaveText("Prestar contas");
    await expect(
      elevator.getByRole("tab", { name: /Cobertura/ }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("três idiomas trocam hero, fachada e elevador", async ({ page }) => {
    await page.goto("/");
    for (const [option, heading, floorTitle, received] of [
      [
        "English (United States)",
        "Condo month closing without loose spreadsheets.",
        "Register and split",
        "Received this month",
      ],
      [
        "Español (España)",
        "Cierre del mes del condominio sin planillas sueltas.",
        "Registrar y repartir",
        "Recibido en el mes",
      ],
      [
        "Português (Brasil)",
        "Fechamento do mês do condomínio sem planilha solta.",
        "Cadastrar e ratear",
        "Recebido no mês",
      ],
    ] as const) {
      await page
        .getByRole("button", { name: /^Idioma|^Language/ })
        .first()
        .click();
      await page.getByRole("option", { name: option }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      await expect(page.locator(".floor-panel h2")).toHaveText(floorTitle);
      await expect(page.locator(".facade")).toContainText(received);
    }
  });
});
