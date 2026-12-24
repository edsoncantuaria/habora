import type { Context, Hono } from "hono";
import type { Db } from "./db.js";
import type { Mailer } from "./mail.js";
import type { FetchFn, PaymentEnv } from "./payments.js";
import { HttpError, checkPhoto } from "./util.js";

export interface AppDeps {
  db: Db;
  mailer: Mailer;
  paymentEnv: PaymentEnv;
  fetchFn: FetchFn;
  staticDir?: string;
  stripeWebhookSecret?: string;
  mpWebhookSecret?: string;
}
export interface SessionUser {
  userId: string;
  companyId: string;
  name: string;
  email: string;
  companyName: string;
  plan: string;
}
export type App = Hono<{
  Variables: { deps: AppDeps; session: SessionUser };
}>;
export type Ctx = Context<{
  Variables: { deps: AppDeps; session: SessionUser };
}>;
export const deps = (c: Ctx): AppDeps => c.get("deps");
export const session = (c: Ctx): SessionUser => c.get("session");

export function param(c: Ctx, name: string): string {
  return c.req.param(name) ?? "";
}
export async function body<T>(c: Ctx): Promise<T> {
  try {
    return (await c.req.json()) as T;
  } catch {
    throw new HttpError(400, "Dados enviados não entendidos.");
  }
}
export function requireText(value: unknown, label: string, max = 200): string {
  if (typeof value !== "string" || value.trim().length === 0)
    throw new HttpError(400, `Informe ${label}.`);
  return value.trim().slice(0, max);
}
export function optionalText(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function requireInt(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    throw new HttpError(400, `Informe ${label} entre ${min} e ${max}.`);
  return value;
}
/** Foto na edição: ausente mantém a atual; texto vazio remove. */
export function nextPhoto(value: unknown, current: string): string {
  return value === undefined ? current : checkPhoto(value);
}
export interface CondoRow {
  id: string;
  companyId: string;
  name: string;
  address: string;
  document: string;
  photo: string;
  dueDay: number;
  fineBp: number;
  interestBp: number;
  createdAt: string;
}
export const CONDO_COLS = `id, company_id AS companyId, name, address, document, photo,
  due_day AS dueDay, fine_bp AS fineBp, interest_bp AS interestBp, created_at AS createdAt`;
export function getCondo(c: Ctx, condoId: string): CondoRow {
  const row = deps(c).db.get<CondoRow>(
    `SELECT ${CONDO_COLS} FROM condos WHERE id = ? AND company_id = ?`,
    condoId,
    session(c).companyId,
  );
  if (!row) throw new HttpError(404, "Condomínio não encontrado.");
  return row;
}
export function getUnit(c: Ctx, unitId: string, condoId?: string) {
  const row = deps(c).db.get<{
    id: string;
    condoId: string;
    label: string;
    block: string;
    fractionPpm: number;
  }>(
    `SELECT id, condo_id AS condoId, label, block, fraction_ppm AS fractionPpm
     FROM units WHERE id = ? AND company_id = ?`,
    unitId,
    session(c).companyId,
  );
  if (!row || (condoId && row.condoId !== condoId))
    throw new HttpError(404, "Unidade não encontrada.");
  return row;
}
