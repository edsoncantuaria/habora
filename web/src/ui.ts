import { reactive } from "vue";
import { localeState } from "./i18n";

export type ToastKind = "ok" | "error" | "warn";
export const toastState = reactive<{
  message: string;
  kind: ToastKind;
  actionLabel: string;
  action: (() => void) | null;
  turn: number;
}>({ message: "", kind: "ok", actionLabel: "", action: null, turn: 0 });
let toastTimer = 0;
export function dismissToast(): void {
  window.clearTimeout(toastTimer);
  toastState.message = "";
}
export function toast(
  message: string,
  kind: ToastKind = "ok",
  action?: { label: string; run: () => void },
): void {
  window.clearTimeout(toastTimer);
  toastState.message = message;
  toastState.kind = kind;
  toastState.actionLabel = action?.label ?? "";
  toastState.action = action?.run ?? null;
  toastState.turn += 1;
  toastTimer = window.setTimeout(dismissToast, kind === "error" ? 8000 : 6000);
}
/** Nome digitado na landing: abre o cadastro do condomínio já preenchido. */
export const START_KEY = "habora-start-condo";
export function fail(err: unknown): void {
  toast(err instanceof Error ? err.message : String(err), "error");
}

export function money(cents: number): string {
  return new Intl.NumberFormat(localeState.locale, {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}
/** "1.234,56" ou "1234.56" -> centavos. */
export function parseMoney(value: string): number {
  const clean = value.replace(/[^\d.,-]/g, "");
  const normalized = clean.includes(",")
    ? clean.replace(/\./g, "").replace(",", ".")
    : clean;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}
export function moneyInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
/** "1,25" (%) -> ppm. */
export function parsePctToPpm(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? Math.round(parsed * 10000) : 0;
}
export function ppmToPct(ppm: number): string {
  return (ppm / 10000)
    .toFixed(4)
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(".", ",");
}
export function bpToPct(bp: number): string {
  return (bp / 100)
    .toFixed(2)
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(".", ",");
}
export function pctToBp(value: string): number {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}
/** DD/MM/AAAA -> AAAA-MM-DD */
export function brToIso(value: string): string {
  const m = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : value.trim();
}
export function isoToBr(value: string): string {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
}
/** MM/AAAA -> AAAA-MM */
export function competenceToIso(value: string): string {
  const m = value.trim().match(/^(\d{2})\/(\d{4})$/);
  return m ? `${m[2]}-${m[1]}` : value.trim();
}
export function competenceToBr(value: string): string {
  const m = value.match(/^(\d{4})-(\d{2})$/);
  return m ? `${m[2]}/${m[1]}` : value;
}
export function currentCompetenceBr(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
}
export function todayBr(): string {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
}
export function dateTime(iso: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(localeState.locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export function formatInt(value: number): string {
  return new Intl.NumberFormat(localeState.locale).format(Math.round(value));
}
