import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'pt-BR', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  logo TEXT NOT NULL DEFAULT '', document TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'essencial', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, company_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT);
CREATE TABLE IF NOT EXISTS condos (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '', document TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '', due_day INTEGER NOT NULL DEFAULT 10,
  fine_bp INTEGER NOT NULL DEFAULT 200, interest_bp INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  label TEXT NOT NULL, block TEXT NOT NULL DEFAULT '',
  fraction_ppm INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
  UNIQUE(condo_id, block, label));
CREATE TABLE IF NOT EXISTS residents (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  unit_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'owner',
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  document TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS fees (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  unit_id TEXT NOT NULL, competence TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', paid_cents INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
  UNIQUE(unit_id, competence));
CREATE TABLE IF NOT EXISTS fee_payments (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  fee_id TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  method TEXT NOT NULL DEFAULT 'manual', paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS assemblies (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  title TEXT NOT NULL, held_on TEXT NOT NULL, location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled', minutes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS agenda_items (
  id TEXT PRIMARY KEY, assembly_id TEXT NOT NULL, title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL, unit_id TEXT NOT NULL,
  choice TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(item_id, unit_id));
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  unit_id TEXT, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open',
  priority TEXT NOT NULL DEFAULT 'normal', created_at TEXT NOT NULL,
  resolved_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  unit_id TEXT, name TEXT NOT NULL, document TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '', entered_at TEXT NOT NULL,
  exited_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  unit_id TEXT NOT NULL, description TEXT NOT NULL,
  carrier TEXT NOT NULL DEFAULT '', received_by TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL, delivered_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ledger (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, condo_id TEXT NOT NULL,
  kind TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  entry_date TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS charges (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, purpose TEXT NOT NULL,
  ref_id TEXT NOT NULL, provider TEXT NOT NULL, method TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', amount_cents INTEGER NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1, checkout_url TEXT NOT NULL DEFAULT '',
  pix_code TEXT NOT NULL DEFAULT '', external_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(provider, event_id));
CREATE INDEX IF NOT EXISTS idx_units_condo ON units(condo_id);
CREATE INDEX IF NOT EXISTS idx_fees_condo ON fees(condo_id, competence, status);
CREATE INDEX IF NOT EXISTS idx_charges_ref ON charges(company_id, purpose, ref_id);
CREATE INDEX IF NOT EXISTS idx_ledger_condo ON ledger(condo_id, entry_date);
`;

export class Db {
  private sqlite: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path) || ".", { recursive: true });
    this.sqlite = new DatabaseSync(path);
    this.sqlite.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.sqlite.exec(SCHEMA);
  }
  run(sql: string, ...params: (string | number | null)[]): void {
    this.sqlite.prepare(sql).run(...params);
  }
  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.sqlite.prepare(sql).get(...params) as T | undefined;
  }
  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.sqlite.prepare(sql).all(...params) as T[];
  }
  tx(fn: () => void): void {
    this.sqlite.exec("BEGIN");
    try {
      fn();
      this.sqlite.exec("COMMIT");
    } catch (err) {
      this.sqlite.exec("ROLLBACK");
      throw err;
    }
  }
  close(): void {
    this.sqlite.close();
  }
}
