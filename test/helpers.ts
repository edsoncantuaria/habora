import { expect } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";

export interface Client {
  cookie: string;
  call: (
    path: string,
    options?: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
      raw?: string;
    },
  ) => Promise<{ status: number; data: Record<string, never> }>;
}

export function makeApp(extra: Record<string, unknown> = {}) {
  const db = new Db(":memory:");
  const sent: { to: string; text: string }[] = [];
  const app = createApp({
    db,
    mailer: {
      configured: true,
      async send(to: string, _subject: string, text: string) {
        sent.push({ to, text });
      },
    },
    paymentEnv: {
      pixKey: "condominio@exemplo.com.br",
      pixCity: "SAO PAULO",
      stripeKey: "",
      mercadoPagoToken: "",
      appUrl: "http://localhost:4173",
    },
    fetchFn: (async () => {
      throw new Error("sem rede nos testes");
    }) as typeof fetch,
    stripeWebhookSecret: "whsec_teste",
    mpWebhookSecret: "mp_teste",
    ...extra,
  });
  return { app, db, sent };
}

export function client(app: ReturnType<typeof createApp>): Client {
  const state: Client = {
    cookie: "",
    async call(path, options = {}) {
      const res = await app.request(path, {
        method: options.method ?? "GET",
        headers: {
          ...(options.body || options.raw
            ? { "Content-Type": "application/json" }
            : {}),
          ...(state.cookie ? { Cookie: state.cookie } : {}),
          ...(options.headers ?? {}),
        },
        body:
          options.raw ??
          (options.body ? JSON.stringify(options.body) : undefined),
      });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) state.cookie = setCookie.split(";")[0];
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        never
      >;
      return { status: res.status, data };
    },
  };
  return state;
}

export async function register(
  app: ReturnType<typeof createApp>,
  email = "eu@exemplo.com",
) {
  const c = client(app);
  const res = await c.call("/api/auth/register", {
    method: "POST",
    body: {
      name: "Edson Exemplo",
      email,
      password: "senha-forte-1",
      companyName: "Administradora Exemplo",
    },
  });
  expect(res.status).toBe(201);
  return c;
}

export async function seedCondo(c: Client) {
  const condo = await c.call("/api/condos", {
    method: "POST",
    body: {
      name: "Residencial Aurora",
      address: "Rua A, 100",
      dueDay: 10,
      fineBp: 200,
      interestBp: 100,
    },
  });
  expect(condo.status).toBe(201);
  const condoId = (condo.data as { condo: { id: string } }).condo.id;
  const units: string[] = [];
  for (const [label, fractionPpm] of [
    ["101", 250000],
    ["102", 250000],
    ["201", 500000],
  ] as const) {
    const unit = await c.call(`/api/condos/${condoId}/units`, {
      method: "POST",
      body: { label, block: "A", fractionPpm },
    });
    expect(unit.status).toBe(201);
    units.push((unit.data as { unit: { id: string } }).unit.id);
  }
  return { condoId, units };
}
