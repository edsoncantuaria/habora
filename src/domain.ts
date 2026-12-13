export interface Plan {
  id: string;
  name: string;
  priceCents: number;
  maxCondos: number;
  maxUnits: number;
}
export const PLANS: Plan[] = [
  {
    id: "essencial",
    name: "Essencial",
    priceCents: 14900,
    maxCondos: 1,
    maxUnits: 60,
  },
  {
    id: "profissional",
    name: "Profissional",
    priceCents: 34900,
    maxCondos: 5,
    maxUnits: 400,
  },
  {
    id: "administradora",
    name: "Administradora",
    priceCents: 74900,
    maxCondos: 50,
    maxUnits: 5000,
  },
];
export const planById = (id: string): Plan =>
  PLANS.find((p) => p.id === id) ?? PLANS[0];

export interface Share {
  unitId: string;
  fractionPpm: number;
}
/**
 * Rateio do orçamento mensal pelas frações ideais. Normaliza pela soma das
 * frações cadastradas e distribui o resto de centavos pelo maior resíduo,
 * de forma determinística (desempate pela ordem da unidade).
 */
export function apportion(
  totalCents: number,
  shares: Share[],
): Map<string, number> {
  const result = new Map<string, number>();
  const sum = shares.reduce((acc, s) => acc + s.fractionPpm, 0);
  if (shares.length === 0 || sum <= 0 || totalCents <= 0) {
    for (const s of shares) result.set(s.unitId, 0);
    return result;
  }
  const parts = shares.map((s, index) => {
    const exact = (totalCents * s.fractionPpm) / sum;
    return {
      unitId: s.unitId,
      base: Math.floor(exact),
      rest: exact % 1,
      index,
    };
  });
  let assigned = parts.reduce((acc, p) => acc + p.base, 0);
  const ordered = [...parts].sort(
    (a, b) => b.rest - a.rest || a.index - b.index,
  );
  for (const part of ordered) {
    if (assigned >= totalCents) break;
    part.base += 1;
    assigned += 1;
  }
  for (const part of parts) result.set(part.unitId, part.base);
  return result;
}

export interface LateConfig {
  fineBp: number;
  interestBp: number;
}
export interface DueBreakdown {
  principalCents: number;
  fineCents: number;
  interestCents: number;
  totalCents: number;
  daysLate: number;
}
const DAY_MS = 86_400_000;
/** Multa única + juros de mora pro-rata die (taxa mensal / 30). */
export function dueBreakdown(
  principalCents: number,
  dueDate: string,
  asOf: string,
  config: LateConfig,
): DueBreakdown {
  const daysLate = Math.max(
    0,
    Math.round((Date.parse(asOf) - Date.parse(dueDate)) / DAY_MS),
  );
  if (daysLate === 0)
    return {
      principalCents,
      fineCents: 0,
      interestCents: 0,
      totalCents: principalCents,
      daysLate,
    };
  const fineCents = Math.round((principalCents * config.fineBp) / 10_000);
  const interestCents = Math.round(
    (principalCents * config.interestBp * daysLate) / (10_000 * 30),
  );
  return {
    principalCents,
    fineCents,
    interestCents,
    totalCents: principalCents + fineCents + interestCents,
    daysLate,
  };
}
export function dueDateFor(competence: string, dueDay: number): string {
  const [year, month] = competence.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(Math.max(dueDay, 1), last);
  return `${competence}-${String(day).padStart(2, "0")}`;
}
export const money = (cents: number): string =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
