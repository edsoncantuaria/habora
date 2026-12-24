import { api } from "../api";
import type { Resident, Unit } from "../types";

export const unitName = (unit: { block?: string | null; label: string }) =>
  unit.block ? `${unit.block} · ${unit.label}` : unit.label;

export const fetchUnits = (condoId: string) =>
  api<{ units: Unit[]; residents: Resident[] }>(`/api/condos/${condoId}/units`);
