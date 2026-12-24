export interface Entry {
  id: string;
  kind: string;
  category: string;
  description: string;
  amountCents: number;
  entryDate: string;
}
export interface Report {
  feesReceivedCents: number;
  otherIncomeCents: number;
  incomeCents: number;
  expenses: { category: string; totalCents: number }[];
  expensesCents: number;
  monthBalanceCents: number;
  balanceBeforeCents: number;
  balanceCents: number;
  openFeesCents: number;
}
