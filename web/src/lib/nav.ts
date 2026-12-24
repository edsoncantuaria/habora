import type { Component } from "vue";
import {
  Building2,
  CalendarCheck,
  House,
  Landmark,
  ReceiptText,
  ShieldCheck,
  Wallet,
  Wrench,
} from "lucide-vue-next";
import { t } from "../i18n";

export const ICONS: Record<string, Component> = {
  home: House,
  condos: Building2,
  fees: ReceiptText,
  assemblies: CalendarCheck,
  tickets: Wrench,
  gate: ShieldCheck,
  accounts: Landmark,
  plan: Wallet,
};
export const GROUPS = [
  { label: "navOperation", keys: ["home", "fees", "tickets", "gate"] },
  { label: "navCommunity", keys: ["condos", "assemblies"] },
  { label: "navFinance", keys: ["accounts", "plan"] },
] as const;
const LABELS: Record<string, string> = {
  home: "tabHome",
  condos: "tabCondos",
  fees: "tabFees",
  assemblies: "tabAssemblies",
  tickets: "tabTickets",
  gate: "tabGate",
  accounts: "tabAccounts",
  plan: "tabPlan",
};
export const tabLabel = (key: string) => t(LABELS[key] ?? key);
