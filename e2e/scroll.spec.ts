import { expect, test, type Page } from "@playwright/test";

const today = new Date().toISOString().slice(0, 10);
const month = today.slice(0, 7);
const monthBr = `${today.slice(5, 7)}/${today.slice(0, 4)}`;

async function seed(page: Page) {
  const post = async (path: string, data: object) => {
    const res = await page.request.post(path, { data });
    expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
    return res.json();
  };
  await post("/api/auth/register", {
    name: "Edson Exemplo",
    email: `scroll-${Date.now()}@exemplo.com`,
    password: "senha-forte-1",
    companyName: "Administradora Scroll",
  });
  const { condo } = await post("/api/condos", {
    name: "Residencial Scroll",
    dueDay: 10,
  });
  const base = `/api/condos/${condo.id}`;
  const { unit } = await post(`${base}/units`, {
    label: "101",
    fractionPpm: 1000000,
  });
  for (const competence of [
    "2026-01",
    "2026-02",
    "2026-03",
    "2026-04",
    "2026-05",
    "2026-06",
    "2026-07",
    "2026-08",
  ]) {
    await post(`${base}/fees/generate`, { competence, totalCents: 100000 });
  }
  for (let i = 0; i < 18; i += 1) {
    await post(`${base}/tickets`, {
      title: `Chamado longo ${i + 1}`,
      unitId: unit.id,
    });
    await post(`${base}/packages`, {
      unitId: unit.id,
      description: `Encomenda longa ${i + 1}`,
    });
  }
  for (let i = 0; i < 24; i += 1) {
    await post(`${base}/ledger`, {
      kind: "expense",
      category: "Manutenção",
      description: `Lançamento longo ${i + 1}`,
      amountCents: 12345,
      entryDate: today,
    });
  }
}

async function goTab(page: Page, name: string) {
  const top = page.locator(".tabs").getByRole("button", { name, exact: true });
  if (await top.isVisible()) {
    await top.click();
    return;
  }
  const bottom = page.locator(".bottom-bar");
  const direct = bottom.getByRole("button", { name, exact: true });
  if ((await direct.count()) > 0) {
    await direct.click();
    return;
  }
  await bottom.getByRole("button", { name: /^Mais|^More|^Más$/ }).click();
  await page
    .locator(".more-sheet")
    .getByRole("button", { name, exact: true })
    .click();
}

async function nestedVertical(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return [{ tag: "MISSING", cls: sel, sh: 0, ch: 0 }];
    return [...root.querySelectorAll<HTMLElement>("*")]
      .filter((el) => {
        if (el.tagName === "TEXTAREA") return false;
        const style = getComputedStyle(el);
        if (!/(auto|scroll)/.test(style.overflowY)) return false;
        return el.scrollHeight > el.clientHeight + 1;
      })
      .map((el) => ({
        tag: el.tagName,
        cls: String(el.className),
        sh: el.scrollHeight,
        ch: el.clientHeight,
      }));
  }, selector);
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`regra D: scroll único por área em ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await seed(page);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hoje no condomínio" }),
    ).toBeVisible();

    // Página longa (muitas ocorrências): quem rola é o documento, não um miolo.
    expect(await nestedVertical(page, ".page")).toEqual([]);
    expect(await nestedVertical(page, ".topbar")).toEqual([]);
    await goTab(page, "Ocorrências");
    await expect(page.locator(".page tbody tr").first()).toBeVisible();
    expect(await nestedVertical(page, ".page")).toEqual([]);
    const pageScroll = await page.evaluate(() => ({
      doc: document.documentElement.scrollHeight > window.innerHeight,
      topbar: getComputedStyle(document.querySelector(".topbar")!).position,
    }));
    expect(pageScroll.doc).toBe(true);
    expect(pageScroll.topbar).toBe("sticky");

    // Modal longo: só o corpo rola; cabeçalho fica parado e o fundo travado.
    await goTab(page, "Condomínios");
    await page.getByRole("button", { name: "Histórico" }).first().click();
    const sheet = page.getByRole("dialog", { name: /^Unidade 101/ });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Encomenda longa 18")).toBeVisible();
    await page.waitForTimeout(400);
    const modal = await page.evaluate(() => {
      const backdrop = document.querySelector(".modal-backdrop")!;
      const box = document.querySelector(".modal")!;
      const body = document.querySelector(".modal-body")!;
      const head = document.querySelector(".modal-head")!;
      return {
        backdropOverflow: getComputedStyle(backdrop).overflowY,
        bodyOverflow: getComputedStyle(body).overflowY,
        bodyScrolls: body.scrollHeight > body.clientHeight + 1,
        htmlLocked: getComputedStyle(document.documentElement).overflowY,
        inViewport: box.getBoundingClientRect().bottom <= innerHeight + 1,
        headTop: head.getBoundingClientRect().top,
        bodyBottom: body.getBoundingClientRect().bottom,
      };
    });
    expect(modal.backdropOverflow).toBe("hidden");
    expect(modal.bodyOverflow).toBe("auto");
    expect(modal.bodyScrolls).toBe(true);
    expect(modal.htmlLocked).toBe("hidden");
    expect(modal.inViewport).toBe(true);
    await page.locator(".modal-body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const headAfter = await page
      .locator(".modal-head")
      .evaluate((el) => el.getBoundingClientRect().top);
    expect(headAfter).toBeCloseTo(modal.headTop, 0);
    const bodyAfter = await page
      .locator(".modal-body")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bodyAfter).toBeCloseTo(modal.bodyBottom, 0);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains("modal-open"),
      ),
    ).toBe(false);

    // Modal com rodapé: o rodapé fica visível enquanto o corpo rola.
    await goTab(page, "Contas");
    await page.getByRole("button", { name: "Imprimir" }).click();
    const report = page.getByRole("dialog", {
      name: new RegExp(`Prestação de contas ${monthBr}`),
    });
    await expect(report).toBeVisible();
    await expect(report.getByText("Lançamento longo 24")).toBeVisible();
    await page.waitForTimeout(400);
    const footer = await page.evaluate(() => {
      const body = document.querySelector(".modal-body")!;
      const actions = body.querySelector(".form-actions")!;
      const rect = actions.getBoundingClientRect();
      return {
        bodyScrolls: body.scrollHeight > body.clientHeight + 1,
        bodyBottom: body.getBoundingClientRect().bottom,
        actionsBottom: rect.bottom,
        actionsTop: rect.top,
        inViewport: rect.bottom <= innerHeight + 1 && rect.top >= 0,
      };
    });
    expect(footer.bodyScrolls).toBe(true);
    expect(footer.inViewport).toBe(true);
    expect(footer.actionsBottom).toBeLessThanOrEqual(footer.bodyBottom + 2);
    await page.locator(".modal-body").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const footerAfter = await page
      .locator(".modal-body .form-actions")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    expect(footerAfter).toBeLessThanOrEqual(footer.bodyBottom + 2);
    expect(footerAfter).toBeGreaterThan(0);
    await page.keyboard.press("Escape");

    if (width < 721) {
      await page
        .locator(".bottom-bar")
        .getByRole("button", { name: "Mais" })
        .click();
      const menu = page.locator(".more-sheet");
      await expect(menu).toBeVisible();
      const sheetState = await menu.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return {
          overflow: getComputedStyle(el).overflowY,
          bottom: rect.bottom,
          top: rect.top,
          max: getComputedStyle(el).maxHeight,
        };
      });
      expect(sheetState.overflow).toBe("auto");
      expect(sheetState.bottom).toBeLessThanOrEqual(height);
      expect(sheetState.top).toBeGreaterThanOrEqual(0);
      await page
        .locator(".more-sheet")
        .getByRole("button", { name: "Plano" })
        .click();
      await expect(page.locator(".more-sheet")).toHaveCount(0);
      await goTab(page, "Início");
    }
    await expect(
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).resolves.toBeLessThanOrEqual(0);
    expect(month).toMatch(/^\d{4}-\d{2}$/);
  });
}
