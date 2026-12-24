/** Avisos do Início e do painel lateral: sempre um por condomínio, como a lista que abrem. */
export type NoticeKind = "overdue" | "tickets" | "packages" | "visitors";

export interface CondoCount {
  condoId: string;
  condoName: string;
  count: number;
}
export interface NoticeCounts {
  overdueByCondo: CondoCount[];
  ticketsByCondo: CondoCount[];
  packagesByCondo: CondoCount[];
  visitorsByCondo: CondoCount[];
}
export interface Notice extends CondoCount {
  kind: NoticeKind;
  label: string;
  dot: string;
}

/** Tela de destino e recorte que mostra exatamente o que foi contado. */
export const NOTICE_TARGET: Record<NoticeKind, { tab: string; view: string }> =
  {
    overdue: { tab: "fees", view: "late" },
    tickets: { tab: "tickets", view: "active" },
    packages: { tab: "gate", view: "packages" },
    visitors: { tab: "gate", view: "visitors" },
  };
const LOOK: Record<NoticeKind, { label: string; dot: string }> = {
  overdue: { label: "dashOverdue", dot: "error" },
  tickets: { label: "dashTickets", dot: "warn" },
  packages: { label: "dashPackages", dot: "warn" },
  visitors: { label: "dashVisitors", dot: "" },
};

export function notices(data: NoticeCounts, kinds: NoticeKind[]): Notice[] {
  return kinds.flatMap((kind) =>
    data[`${kind}ByCondo`].map((row) => ({ ...row, ...LOOK[kind], kind })),
  );
}
