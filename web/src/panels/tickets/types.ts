export interface Ticket {
  id: string;
  unitId: string | null;
  unitLabel: string | null;
  block: string | null;
  title: string;
  description: string;
  photo: string;
  status: string;
  priority: string;
  createdAt: string;
}
