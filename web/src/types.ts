export interface Company {
  id: string;
  name: string;
  slug: string;
  logo: string;
  document: string;
  phone: string;
  address: string;
  plan: string;
}
export interface Me {
  user: { id: string; name: string; email: string };
  company: Company;
}
export interface Condo {
  id: string;
  name: string;
  address: string;
  document: string;
  photo: string;
  dueDay: number;
  fineBp: number;
  interestBp: number;
  units?: number;
}
export interface Unit {
  id: string;
  condoId: string;
  label: string;
  block: string;
  fractionPpm: number;
}
export interface Resident {
  id: string;
  condoId: string;
  unitId: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  document: string;
  photo: string;
}
export interface Fee {
  id: string;
  condoId: string;
  unitId: string;
  unitLabel: string;
  block: string;
  competence: string;
  amountCents: number;
  dueDate: string;
  status: string;
  paidCents: number;
  paidAt: string;
  fineCents: number;
  interestCents: number;
  totalCents: number;
  daysLate: number;
  remainingCents: number;
  overdue: boolean;
}
export interface Charge {
  id: string;
  purpose: string;
  refId: string;
  provider: string;
  status: string;
  amountCents: number;
  installments: number;
  checkoutUrl: string;
  pixCode: string;
  createdAt: string;
  paidAt: string;
}
export interface Plan {
  id: string;
  name: string;
  priceCents: number;
  maxCondos: number;
  maxUnits: number;
}
