/** Máscaras e validações de entrada. Funções puras, sem DOM. */
export const digits = (value: string): string => value.replace(/\D/g, "");

/** Telefone BR; aceita colar com +55. Número de outro país (+1, +351) fica como veio. */
export function maskPhone(value: string): string {
  const raw = value.trim();
  if (raw.startsWith("+") && !"+55".startsWith(raw.slice(0, 3)))
    return raw.replace(/[^\d+ ()-]/g, "").slice(0, 22);
  if (raw === "+" || raw === "+5") return raw;
  let d = digits(raw);
  if (d.startsWith("55") && (raw.startsWith("+") || d.length > 11))
    d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  const area = d.slice(0, 2);
  const rest = d.slice(2);
  const split = d.length > 10 ? 5 : 4;
  if (rest.length <= split) return `(${area}) ${rest}`;
  return `(${area}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

export function telHref(phone: string): string {
  const d = digits(phone);
  if (!d) return "";
  if (phone.trim().startsWith("+")) return `tel:+${d}`;
  return `tel:+55${d}`;
}

function pattern(d: string, shape: string): string {
  let out = "";
  let i = 0;
  for (const char of shape) {
    if (i >= d.length) break;
    out += char === "#" ? d[i++] : char;
  }
  return out;
}

/** CPF ou CNPJ. Documento com letras (passaporte, RG) passa sem alteração. */
export function maskTaxId(value: string): string {
  if (/[^\d./\s-]/.test(value)) return value;
  const d = digits(value).slice(0, 14);
  return d.length <= 11
    ? pattern(d, "###.###.###-##")
    : pattern(d, "##.###.###/####-##");
}

function checkDigit(d: string, weights: number[]): number {
  const sum = weights.reduce((acc, w, i) => acc + w * Number(d[i]), 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}
const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Vazio e documento com letras são aceitos; só CPF/CNPJ tem dígito conferido. */
export function isValidTaxId(value: string): boolean {
  if (!value.trim() || /[^\d./\s-]/.test(value)) return true;
  const d = digits(value);
  if (/^(\d)\1+$/.test(d)) return false;
  if (d.length === 11) {
    const first = checkDigit(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const second = checkDigit(d, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    return d.endsWith(`${first}${second}`);
  }
  if (d.length === 14) {
    const first = checkDigit(d, CNPJ_WEIGHTS.slice(1));
    const second = checkDigit(d, CNPJ_WEIGHTS);
    return d.endsWith(`${first}${second}`);
  }
  return false;
}

/**
 * Valor em reais enquanto se digita: milhar agrupado e uma vírgula com 2 casas.
 * Ponto vale como vírgula quando é o último caractere ou em valor colado (1234.56).
 */
export function maskMoney(value: string): string {
  let clean = value.replace(/[^\d.,]/g, "");
  if (!clean.includes(",")) {
    if (/^\d{4,}\.\d{1,2}$/.test(clean) || /^0?\.\d{1,2}$/.test(clean))
      clean = clean.replace(".", ",");
    else if (clean.endsWith(".")) clean = `${clean.slice(0, -1)},`;
  }
  const [whole, ...decimals] = clean.split(",");
  const int = digits(whole)
    .replace(/^0+(?=\d)/, "")
    .slice(0, 8);
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (!clean.includes(",")) return grouped;
  return `${grouped || "0"},${digits(decimals.join("")).slice(0, 2)}`;
}

function maskDecimal(value: string, places: number): string {
  const clean = value.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const [whole, ...decimals] = clean.split(",");
  const int = whole.slice(0, 3);
  if (!clean.includes(",")) return int;
  return `${int || "0"},${decimals.join("").slice(0, places)}`;
}
export const maskPercent = (value: string): string => maskDecimal(value, 2);
export const maskFraction = (value: string): string => maskDecimal(value, 4);
export const maskDay = (value: string): string => digits(value).slice(0, 2);
export const maskDate = (value: string): string =>
  pattern(digits(value).slice(0, 8), "##/##/####");
export const maskMonth = (value: string): string =>
  pattern(digits(value).slice(0, 6), "##/####");

/** DD/MM/AAAA de um dia que existe no calendário. */
export function isBrDate(value: string): boolean {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
export const isBrMonth = (value: string): boolean =>
  /^(0[1-9]|1[0-2])\/\d{4}$/.test(value);
export function shiftMonth(value: string, delta: number): string {
  const [month, year] = value.split("/").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${String(date.getUTCMonth() + 1).padStart(2, "0")}/${date.getUTCFullYear()}`;
}
