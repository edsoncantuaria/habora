export interface AssemblyItem {
  id: string;
  title: string;
  votes: { unitId: string; choice: string }[];
  tally: {
    yes: number;
    no: number;
    abstain: number;
    yesPpm: number;
    noPpm: number;
    abstainPpm: number;
  };
}
export interface Assembly {
  id: string;
  title: string;
  heldOn: string;
  location: string;
  status: string;
  minutes: string;
  items: AssemblyItem[];
}
