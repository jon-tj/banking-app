/* How the bank is kept in the database: one table per collection, loaded
   into the Bank object the rules work on, and written back as only the rows
   that changed. Pure: the database itself sits behind `Backend`, so the same
   code runs against the real tables and against a stand-in in tests. */

import {
  VERSION,
  type AccessEntry, type Account, type Bank, type Consent, type Flag, type FlagStep, type Group, type LogEntry,
  type LoginAttempt, type Member, type Router, type RouterVersion, type Rule, type Tx, type User,
} from "./core";

export const TABLES = [
  "users", "accounts", "groups", "memberships", "routers", "router_rules", "router_versions",
  "transactions", "flags", "flag_notes", "consents", "audit_log", "login_attempts",
] as const;
export type Table = (typeof TABLES)[number];
export type Cell = string | number | boolean | null;
/** `id` identifies the row in its table; `pos` keeps the order of the collection. */
export type Row = { id: string; pos: number } & Record<string, Cell>;
export type Rows = Record<Table, Row[]>;
export type Changes = Partial<Record<Table, { put: Row[]; del: string[] }>>;
export type Snapshot = { version: number; seq: number; admins: string[]; tables: Partial<Rows> };

export interface Backend {
  /** Every table as of one moment, or null when the bank was never stored. */
  load(): Promise<Snapshot | null>;
  /**
   * Write the changed rows and raise the version, all or nothing. Returns
   * false, writing nothing, when the stored version is not `expected`
   * (-1: the bank must not exist yet).
   */
  apply(expected: number, seq: number, changes: Changes): Promise<boolean>;
}

/* ---------- fields of the Bank object and the columns that hold them ---------- */

type Spec = readonly (string | readonly [prop: string, column: string])[];
export const COLUMNS = {
  users: ["id", "name", "email", "hue", "created", "salt", "hash", "fails", ["blockedUntil", "blocked_until"]],
  accounts: ["id", "type", ["no", "number"], "name", "created", "owner", ["group", "group_id"], "closed"],
  groups: ["id", "name", "template", "visibility", "owner", "created", "dissolved"],
  memberships: [["user", "user_id"], "role", "state", "invited", "joined", ["offerMode", "offer_mode"], ["offerValue", "offer_value"]],
  routers: ["id", ["no", "number"], ["rest", "rest_id"], "owner", ["group", "group_id"], "scope"],
  router_rules: [["to", "target"], "mode", "value"],
  // The rules of a version are kept together, as JSON text in the `rules` column.
  router_versions: ["n", "ts", ["rest", "rest_id"], "scope"],
  transactions: ["id", "ts", "type", "amount", "actor", ["from", "from_id"], ["to", "to_id"], "payer", "payee", ["ref", "reference"], "memo", "via", "category", "salary", ["rv", "router_version"]],
  flags: ["id", ["tx", "tx_id"], "reporter", "reason", "ts", "state", "outcome"],
  flag_notes: ["ts", ["by", "by_user"], "state", "outcome", "note"],
  consents: ["id", ["flag", "flag_id"], "subject", ["admin", "admin_id"], "state", "ts", ["expiresAt", "expires_at"], "reason"],
  log: ["ts", "actor", "text", ["group", "group_id"]],
  access: ["ts", ["admin", "actor"], "subject", ["flag", "flag_id"]],
  login_attempts: ["ts", "email", "ok", "note"],
} as const satisfies Record<string, Spec>;

const pair = (f: Spec[number]) => (typeof f === "string" ? ([f, f] as const) : f);

function enc(o: object, spec: Spec, id: string, pos: number, extra: Record<string, Cell> = {}): Row {
  const src = o as Record<string, Cell | undefined>;
  const r: Row = { id, pos, ...extra };
  for (const f of spec) {
    const [prop, col] = pair(f);
    r[col] = src[prop] ?? null;
  }
  return r;
}
function dec<T>(r: Row, spec: Spec): T {
  const o: Record<string, Cell> = {};
  for (const f of spec) {
    const [prop, col] = pair(f);
    const v = r[col];
    if (v !== null && v !== undefined) o[prop] = v;
  }
  return o as T;
}

/** The bank as rows. Administrator rights and the session are not part of it. */
export function toRows(b: Bank): Rows {
  const t: Rows = {
    users: [], accounts: [], groups: [], memberships: [], routers: [], router_rules: [], router_versions: [],
    transactions: [], flags: [], flag_notes: [], consents: [], audit_log: [], login_attempts: [],
  };
  b.users.forEach((u, i) => t.users.push(enc(u, COLUMNS.users, u.id, i)));
  b.accounts.forEach((a, i) => t.accounts.push(enc(a, COLUMNS.accounts, a.id, i)));
  b.groups.forEach((g, i) => {
    t.groups.push(enc(g, COLUMNS.groups, g.id, i));
    g.members.forEach((m, j) => t.memberships.push(enc(m, COLUMNS.memberships, `${g.id}/${m.user}`, j, { group_id: g.id })));
  });
  b.routers.forEach((r, i) => {
    t.routers.push(enc(r, COLUMNS.routers, r.id, i));
    r.rules.forEach((rule, j) => t.router_rules.push(enc(rule, COLUMNS.router_rules, `${r.id}/${j}`, j, { router_id: r.id })));
    (r.versions ?? []).forEach((ver, j) =>
      t.router_versions.push(enc(ver, COLUMNS.router_versions, `${r.id}/${ver.n}`, j, { router_id: r.id, rules: JSON.stringify(ver.rules) })));
  });
  b.tx.forEach((x, i) => t.transactions.push(enc(x, COLUMNS.transactions, x.id, i)));
  b.flags.forEach((f, i) => {
    t.flags.push(enc(f, COLUMNS.flags, f.id, i));
    f.history.forEach((h, j) => t.flag_notes.push(enc(h, COLUMNS.flag_notes, `${f.id}/${j}`, j, { flag_id: f.id })));
  });
  b.consents.forEach((c, i) => t.consents.push(enc(c, COLUMNS.consents, c.id, i)));
  b.log.forEach((l, i) => t.audit_log.push(enc(l, COLUMNS.log, `change/${i}`, i, { kind: "change" })));
  b.access.forEach((a, i) => t.audit_log.push(enc(a, COLUMNS.access, `access/${i}`, i, { kind: "access" })));
  b.attempts.forEach((a, i) => t.login_attempts.push(enc(a, COLUMNS.login_attempts, String(i), i)));
  return t;
}

const ordered = (rows: Row[] | undefined) => [...(rows ?? [])].sort((a, b) => a.pos - b.pos);
function children(rows: Row[] | undefined, parent: string) {
  const out = new Map<string, Row[]>();
  for (const r of ordered(rows)) {
    const key = String(r[parent]);
    const list = out.get(key);
    if (list) list.push(r);
    else out.set(key, [r]);
  }
  return out;
}

/** The Bank object the rules work on, built from the rows. */
export function fromRows(t: Partial<Rows>, admins: readonly string[], seq: number): Bank {
  const isAdmin = new Set(admins);
  const members = children(t.memberships, "group_id");
  const rules = children(t.router_rules, "router_id");
  const versions = children(t.router_versions, "router_id");
  const versionsOf = (id: string) => {
    const list = (versions.get(id) ?? []).map((x): RouterVersion => ({
      ...dec<Omit<RouterVersion, "rules">>(x, COLUMNS.router_versions),
      rules: JSON.parse(String(x["rules"] ?? "[]")) as Rule[],
    }));
    return list.length ? { versions: list } : {};
  };
  const notes = children(t.flag_notes, "flag_id");
  const audit = ordered(t.audit_log);
  return {
    v: VERSION, seq, me: null, lastSeen: 0,
    settings: { collapse: false, period: "90", showOut: true },
    users: ordered(t.users).map((r) => {
      const u = dec<User>(r, COLUMNS.users);
      if (isAdmin.has(u.id)) u.admin = true;
      return u;
    }),
    accounts: ordered(t.accounts).map((r) => dec<Account>(r, COLUMNS.accounts)),
    groups: ordered(t.groups).map((r) => ({
      ...dec<Omit<Group, "members">>(r, COLUMNS.groups),
      members: (members.get(r.id) ?? []).map((m) => dec<Member>(m, COLUMNS.memberships)),
    })),
    routers: ordered(t.routers).map((r) => ({
      ...dec<Omit<Router, "rules">>(r, COLUMNS.routers),
      rules: (rules.get(r.id) ?? []).map((x) => dec<Rule>(x, COLUMNS.router_rules)),
      ...versionsOf(r.id),
    })),
    tx: ordered(t.transactions).map((r) => dec<Tx>(r, COLUMNS.transactions)),
    flags: ordered(t.flags).map((r) => ({
      ...dec<Omit<Flag, "history">>(r, COLUMNS.flags),
      history: (notes.get(r.id) ?? []).map((h) => dec<FlagStep>(h, COLUMNS.flag_notes)),
    })),
    consents: ordered(t.consents).map((r) => dec<Consent>(r, COLUMNS.consents)),
    log: audit.filter((r) => r["kind"] === "change").map((r) => dec<LogEntry>(r, COLUMNS.log)),
    access: audit.filter((r) => r["kind"] === "access").map((r) => dec<AccessEntry>(r, COLUMNS.access)),
    attempts: ordered(t.login_attempts).map((r) => dec<LoginAttempt>(r, COLUMNS.login_attempts)),
  };
}

type Index = Record<Table, Map<string, string>>;
function indexOf(rows: Rows): Index {
  const out = {} as Index;
  for (const name of TABLES) out[name] = new Map(rows[name].map((r) => [r.id, JSON.stringify(r)]));
  return out;
}

/** The rows that are new or different, and the ids of rows that are gone. */
export function changedRows(before: Index | null, after: Rows): Changes {
  const out: Changes = {};
  for (const name of TABLES) {
    const old = before?.[name] ?? new Map<string, string>();
    const seen = new Set<string>();
    const put = after[name].filter((r) => {
      seen.add(r.id);
      return old.get(r.id) !== JSON.stringify(r);
    });
    const del = [...old.keys()].filter((id) => !seen.has(id));
    if (put.length || del.length) out[name] = { put, del };
  }
  return out;
}

export type Mutate = <T>(fn: (bank: Bank) => { save: boolean; result: T }) => Promise<T>;

/**
 * The bank on top of a backend. `first` supplies the content when the bank
 * was never stored.
 */
export function bankStore(backend: Backend, first: () => Promise<Bank> | Bank) {
  async function read() {
    for (let attempt = 0; attempt < 3; attempt++) {
      const snap = await backend.load();
      if (snap) {
        const bank = fromRows(snap.tables, snap.admins, snap.seq);
        return { bank, version: snap.version, before: indexOf(toRows(bank)) };
      }
      const start = await first();
      await backend.apply(-1, start.seq, changedRows(null, toRows(start)));
    }
    throw new Error("Could not start the bank");
  }

  async function loadBank(): Promise<{ bank: Bank; version: number }> {
    const { bank, version } = await read();
    return { bank, version };
  }

  /**
   * Apply a change atomically. `fn` works on a fresh copy and says whether to
   * save it. The save only succeeds if nobody else saved in between; otherwise
   * the change is re-run on the newer state, so simultaneous requests are
   * applied one after another and no update is lost.
   */
  const mutateBank: Mutate = async (fn) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const { bank, version, before } = await read();
      const { save, result } = fn(bank);
      if (!save) return result;
      if (await backend.apply(version, bank.seq, changedRows(before, toRows(bank)))) return result;
      await new Promise((r) => setTimeout(r, 10 + Math.random() * 40 * Math.min(attempt + 1, 6)));
    }
    throw new Error("The bank is busy. Try again.");
  };

  return { loadBank, mutateBank };
}
