import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 4185;
const BASE = `http://127.0.0.1:${PORT}`;
rmSync("/tmp/habora-shots.db", { force: true });
rmSync("/tmp/habora-shots.db-wal", { force: true });
rmSync("/tmp/habora-shots.db-shm", { force: true });
const server = spawn("node", ["dist/main.js"], {
  env: {
    ...process.env,
    PORT: String(PORT),
    APP_URL: BASE,
    HABORA_DB: "/tmp/habora-shots.db",
    PIX_KEY: "condominio@exemplo.com.br",
  },
  stdio: "ignore",
});

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // servidor subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("servidor não subiu");
}

let cookie = "";
async function api(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const data = await res.json();
  if (!res.ok) throw new Error(`${path}: ${JSON.stringify(data)}`);
  return data;
}

async function facadePhoto(page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext("2d");
    const sky = ctx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, "#cfd8e3");
    sky.addColorStop(1, "#eef1f5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 960, 540);
    const towers = [
      [120, 90, 210, 450, "#8a94a3"],
      [380, 40, 240, 500, "#6f7a89"],
      [670, 130, 190, 410, "#99a3b1"],
    ];
    for (const [x, y, w, h, color] of towers) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let row = 0; row < 9; row++)
        for (let col = 0; col < 4; col++)
          ctx.fillRect(x + 22 + col * (w / 4), y + 26 + row * (h / 10), 26, 18);
    }
    ctx.fillStyle = "#5c6656";
    ctx.fillRect(0, 500, 960, 40);
    return canvas.toDataURL("image/jpeg", 0.85);
  });
}

async function seed(page) {
  const photo = await facadePhoto(page);
  await api("/api/auth/register", {
    name: "Edson Exemplo",
    email: "capturas@habora.example.com",
    password: "senha-forte-1",
    companyName: "Administradora Exemplo",
  });
  const { condo } = await api("/api/condos", {
    name: "Residencial Aurora",
    address: "Rua das Palmeiras, 100 — Centro",
    document: "12.345.678/0001-90",
    photo,
    dueDay: 10,
    fineBp: 200,
    interestBp: 100,
  });
  const units = [];
  const labels = [
    ["A", "101", 125000],
    ["A", "102", 125000],
    ["A", "201", 125000],
    ["A", "202", 125000],
    ["B", "101", 125000],
    ["B", "102", 125000],
    ["B", "201", 125000],
    ["B", "202", 125000],
  ];
  for (const [block, label, fractionPpm] of labels) {
    const { unit } = await api(`/api/condos/${condo.id}/units`, {
      label,
      block,
      fractionPpm,
    });
    units.push(unit.id);
  }
  const residents = [
    ["Marina Duarte", 0, "owner"],
    ["Roberto Sales", 1, "owner"],
    ["Ana Beatriz Lima", 4, "tenant"],
    ["Carlos Menezes", 6, "owner"],
  ];
  for (const [name, index, role] of residents)
    await api(`/api/condos/${condo.id}/residents`, {
      unitId: units[index],
      name,
      role,
      phone: "21 98888-1111",
    });
  const now = new Date();
  const competence = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevCompetence = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}`;
  await api(`/api/condos/${condo.id}/fees/generate`, {
    competence: prevCompetence,
    totalCents: 480000,
  });
  await api(`/api/condos/${condo.id}/fees/generate`, {
    competence,
    totalCents: 500000,
  });
  const { fees } = await api(
    `/api/condos/${condo.id}/fees?competence=${competence}`,
  );
  for (const fee of fees.slice(0, 5))
    await api(`/api/fees/${fee.id}/payments`, {
      amountCents: fee.remainingCents,
      method: "pix-manual",
    });
  const { assembly } = await api(`/api/condos/${condo.id}/assemblies`, {
    title: "Assembleia ordinária",
    heldOn: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-20`,
    location: "Salão de festas",
    items: ["Aprovar o orçamento do próximo ano", "Reforma da portaria"],
  });
  await api(`/api/assemblies/${assembly.id}/status`, { status: "open" });
  await api(
    `/api/assemblies/${assembly.id}/items/${assembly.items[0].id}/vote`,
    {
      unitId: units[0],
      choice: "yes",
    },
  );
  await api(
    `/api/assemblies/${assembly.id}/items/${assembly.items[0].id}/vote`,
    {
      unitId: units[4],
      choice: "yes",
    },
  );
  await api(`/api/condos/${condo.id}/tickets`, {
    title: "Vazamento na garagem",
    description: "Mancha de umidade perto da vaga 12.",
    priority: "high",
  });
  await api(`/api/condos/${condo.id}/tickets`, {
    title: "Lâmpada do corredor B",
    unitId: units[5],
    priority: "normal",
  });
  await api(`/api/condos/${condo.id}/visitors`, {
    name: "Carlos Entregador",
    unitId: units[1],
    purpose: "Entrega",
    document: "RG 12.345.678",
  });
  await api(`/api/condos/${condo.id}/packages`, {
    unitId: units[2],
    description: "Caixa média",
    carrier: "Correios",
    receivedBy: "Portaria",
  });
  await api(`/api/condos/${condo.id}/ledger`, {
    kind: "expense",
    category: "Limpeza",
    description: "Equipe de limpeza",
    amountCents: 180000,
    entryDate: `${competence}-05`,
  });
  await api(`/api/condos/${condo.id}/ledger`, {
    kind: "expense",
    category: "Portaria",
    description: "Portaria terceirizada",
    amountCents: 220000,
    entryDate: `${competence}-06`,
  });
  await api(`/api/condos/${condo.id}/ledger`, {
    kind: "income",
    category: "Salão",
    description: "Aluguel do salão de festas",
    amountCents: 40000,
    entryDate: `${competence}-07`,
  });
}

async function shot(page, name, width, height = 900) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `capturas/${name}-${width}.png` });
  process.stdout.write(`capturas/${name}-${width}.png\n`);
}

async function shotAt(page, name, width, selector, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(BASE);
  await page.waitForTimeout(300);
  await page.locator(selector).scrollIntoViewIfNeeded();
  await page.evaluate((sel) => {
    const top = document.querySelector(sel).getBoundingClientRect().top;
    window.scrollBy(0, top - 90);
  }, selector);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `capturas/${name}-${width}.png` });
  process.stdout.write(`capturas/${name}-${width}.png\n`);
}

try {
  await waitHealth();
  mkdirSync("capturas", { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(BASE);
  await seed(page);
  const sessionValue = cookie.split("=").slice(1).join("=");
  await context.addCookies([
    { name: "habora_session", value: sessionValue, url: BASE },
  ]);
  await page.reload();
  await page.waitForTimeout(600);

  await shot(page, "inicio", 1440);
  const sideToggle = page.getByRole("button", {
    name: "Recolher ou expandir o painel",
  });
  await sideToggle.click();
  await page.getByRole("button", { name: "Cobranças" }).first().hover();
  await page.waitForTimeout(700);
  await shot(page, "painel-recolhido", 1440);
  await shot(page, "painel-recolhido", 1024);
  await sideToggle.click();
  await page.mouse.move(700, 400);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Condomínios" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "condominios", 1440);
  await page.getByRole("button", { name: "Cobranças" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "cobrancas", 1440);
  await page.getByRole("button", { name: "Assembleias" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "assembleias", 1440);
  await page.getByRole("button", { name: "Ocorrências" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "ocorrencias", 1440);
  await page.getByRole("button", { name: "Contas" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "contas", 1440);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForTimeout(600);
  await shot(page, "inicio", 390, 844);
  await page.getByRole("button", { name: "Cobranças" }).last().click();
  await page.waitForTimeout(400);
  await shot(page, "cobrancas", 390, 844);

  const anon = await browser.newContext();
  const landing = await anon.newPage();
  await landing.goto(BASE);
  await landing.waitForTimeout(500);
  await shot(landing, "landing", 1440);
  await shotAt(landing, "landing-atos", 1440, "#act3");
  await shotAt(landing, "landing-atos", 390, "#act3", 844);
  await shot(landing, "landing", 390, 844);
  await landing.getByRole("button", { name: "Entrar na conta" }).click();
  await shot(landing, "login", 1440);
  await shot(landing, "login", 390, 844);
  await browser.close();
} finally {
  server.kill();
}
