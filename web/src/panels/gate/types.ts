export interface Visitor {
  id: string;
  unitLabel: string | null;
  block: string | null;
  name: string;
  document: string;
  purpose: string;
  enteredAt: string;
  exitedAt: string;
}
export interface Pkg {
  id: string;
  unitLabel: string | null;
  block: string | null;
  description: string;
  carrier: string;
  receivedBy: string;
  receivedAt: string;
  deliveredAt: string;
}
