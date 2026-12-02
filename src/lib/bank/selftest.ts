/* The administrator's self-test: checks that run against the real database
   with users, accounts and a group of their own. Everything it creates has
   an id starting with "selftest-" and is removed again, so the other data is
   never changed. Pure, so the page, the server and the tests share it. */

import { deposit, makeNo, transfer, won, type Bank } from "./core";

export const ST = "selftest-";
export const UA = ST + "a";
export const UB = ST + "b";
export const SA = ST + "a-sp";
export const SB = ST + "b-sp";
export const GROUP = ST + "g";
export const GA = ST + "g-0";
export const RUNS = 20; // requests started at the same time
export const UNIT = 1000;
export const FUND = 10000;
export const INSUFFICIENT = "Insufficient balance.";
const FUNDING = "Self-test funding";

export const CHECKS = ["transfer", "payment", "crossing"] as const;
export type CheckName = (typeof CHECKS)[number];
export type Line = { ok: boolean; text: string };
export type Facts = { balances: Record<string, number>; transfers: number; payments: number };

const mine = (id: string | undefined) => !!id && id.startsWith(ST);

/** Remove everything the self-test created. Says whether anything was there. */
export function clean(s: Bank): boolean {
  const size = () => s.users.length + s.accounts.length + s.groups.length + s.routers.length + s.tx.length + s.flags.length + s.consents.length + s.log.length + s.access.length;
  const before = size();
  const gone = new Set(s.tx.filter((t) => mine(t.actor) || mine(t.from) || mine(t.to)).map((t) => t.id));
  const flags = new Set(s.flags.filter((f) => gone.has(f.tx) || mine(f.reporter)).map((f) => f.id));
  s.consents = s.consents.filter((c) => !flags.has(c.flag) && !mine(c.subject));
  s.access = s.access.filter((a) => !flags.has(a.flag) && !mine(a.subject));
  s.flags = s.flags.filter((f) => !flags.has(f.id));
  s.tx = s.tx.filter((t) => !gone.has(t.id));
  s.log = s.log.filter((l) => !mine(l.actor) && !mine(l.group));
  s.routers = s.routers.filter((r) => !mine(r.id) && !mine(r.owner) && !mine(r.group));
  s.accounts = s.accounts.filter((a) => !mine(a.id) && !mine(a.owner) && !mine(a.group));
  s.groups = s.groups.filter((g) => !mine(g.id) && !mine(g.owner));
  for (const g of s.groups) g.members = g.members.filter((m) => !mine(m.user));
  s.users = s.users.filter((u) => !mine(u.id));
  return size() !== before;
}

/** The test users, accounts and money one check starts from. Leftovers of an earlier run go first. */
export function fixture(s: Bank, check: CheckName): void {
  clean(s);
  const now = Date.now();
  const taken = new Set([...s.accounts, ...s.routers].map((x) => x.no));
  const no = (type: "spending" | "owt") => {
    let n = makeNo(type);
    while (taken.has(n)) n = makeNo(type);
    taken.add(n);
    return n;
  };
  // Without a stored password nobody can log in as a test user.
  s.users.push(
    { id: UA, name: "Self-test A", email: "a@selftest.invalid", hue: 200 },
    { id: UB, name: "Self-test B", email: "b@selftest.invalid", hue: 20 },
  );
  s.accounts.push(
    { id: SA, type: "spending", owner: UA, name: "Self-test A", no: no("spending"), created: now },
    { id: SB, type: "spending", owner: UB, name: "Self-test B", no: no("spending"), created: now },
  );
  deposit(s, SA, FUND, "Self-test", FUNDING, UA);
  if (check === "crossing") deposit(s, SB, FUND, "Self-test", FUNDING, UB);
  if (check === "payment") {
    s.groups.push({
      id: GROUP, name: "Self-test group", template: "custom", visibility: "members", owner: UA, created: now,
      members: [{ user: UB, role: "payer", state: "active", joined: now }],
    });
    s.accounts.push({ id: GA, type: "owt", group: GROUP, name: "Self-test group", no: no("owt"), created: now });
    transfer(s, SA, GA, FUND, UA, FUNDING);
  }
}

/** Request number `i` of a check: who asks, and for which operation. */
export function stepRequest(check: CheckName, i: number): { uid: string; name: "transfer" | "pay"; args: unknown[] } {
  if (check === "payment") return { uid: i % 2 ? UB : UA, name: "pay", args: [GA, "Self-test payee", "self-test", UNIT, "other"] };
  const back = check === "crossing" && i >= RUNS / 2;
  return { uid: back ? UB : UA, name: "transfer", args: back ? [SB, SA, UNIT, "Self-test"] : [SA, SB, UNIT, "Self-test"] };
}

/** What the database holds for the test accounts, read from the ledger. */
export function facts(s: Bank): Facts {
  const balances: Record<string, number> = { [SA]: 0, [SB]: 0, [GA]: 0 };
  let transfers = 0;
  let payments = 0;
  for (const t of s.tx) {
    if (t.to && t.to in balances) balances[t.to] = (balances[t.to] ?? 0) + t.amount;
    if (t.from && t.from in balances) balances[t.from] = (balances[t.from] ?? 0) - t.amount;
    if (!mine(t.actor) || t.memo === FUNDING) continue;
    if (t.type === "transfer") transfers += 1;
    if (t.type === "payment") payments += 1;
  }
  return { balances, transfers, payments };
}

/** Whether a check passed: the answers of its requests against what the database holds afterwards. */
export function judge(check: CheckName, errors: readonly string[], f: Facts): Line[] {
  const ok = errors.filter((e) => e === "").length;
  const short = errors.filter((e) => e.startsWith(INSUFFICIENT)).length;
  const other = errors.length - ok - short;
  const bal = (id: string) => f.balances[id] ?? 0;
  const half = RUNS / 2;
  if (check === "crossing") {
    const total = bal(SA) + bal(SB);
    return [
      { ok: errors.length === RUNS && ok === RUNS, text: `${ok} of ${RUNS} transfers completed` },
      { ok: total === 2 * FUND, text: `Total of both accounts is ${won(total)} (was ${won(2 * FUND)})` },
      { ok: f.transfers === RUNS, text: `${f.transfers} transfer rows stored (expected ${RUNS})` },
    ];
  }
  const source = check === "transfer" ? SA : GA;
  const rows = check === "transfer" ? f.transfers : f.payments;
  const word = check === "transfer" ? "transfer" : "payment";
  return [
    { ok: ok === half, text: `${ok} ${word}s succeeded (expected ${half})` },
    { ok: short === half && other === 0, text: `${short} rejected for insufficient balance (expected ${half})${other ? `, ${other} failed otherwise` : ""}` },
    { ok: bal(source) === 0, text: `Balance ended at ${won(bal(source))} (expected ₩0)` },
    { ok: rows === half, text: `${rows} ${word} rows stored (expected ${half})` },
  ];
}

/** NFR-02 on the whole ledger: no negative balance, nothing created or lost, every routed amount fully split. */
export function ledgerCheck(s: Bank): Line[] {
  const known = new Set([...s.accounts, ...s.routers].map((x) => x.id));
  const routers = new Set(s.routers.map((r) => r.id));
  const bal = new Map<string, number>();
  const split = new Map<string, number>(); // cause -> sum of the splits it caused
  let deposits = 0;
  let payments = 0;
  for (const t of s.tx) {
    if (t.to) bal.set(t.to, (bal.get(t.to) ?? 0) + t.amount);
    if (t.from) bal.set(t.from, (bal.get(t.from) ?? 0) - t.amount);
    if (t.type === "deposit") deposits += t.amount;
    if (t.type === "payment") payments += t.amount;
    if (t.via && t.from && routers.has(t.from)) split.set(t.via, (split.get(t.via) ?? 0) + t.amount);
  }
  const negative = [...known].filter((id) => (bal.get(id) ?? 0) < 0);
  const sum = [...known].reduce((n, id) => n + (bal.get(id) ?? 0), 0);
  const routed = s.tx.filter((t) => t.to && routers.has(t.to));
  const unsplit = routed.filter((t) => (split.get(t.id) ?? 0) !== t.amount);
  return [
    { ok: negative.length === 0, text: negative.length ? `${negative.length} of ${known.size} accounts and routers are below ₩0: ${negative.slice(0, 5).join(", ")}` : `None of ${known.size} accounts and routers is below ₩0` },
    { ok: sum === deposits - payments, text: `All balances together are ${won(sum)}; deposits minus payments are ${won(deposits - payments)}` },
    { ok: unsplit.length === 0, text: unsplit.length ? `${unsplit.length} of ${routed.length} amounts sent to a router differ from their splits: ${unsplit.slice(0, 5).map((t) => t.id).join(", ")}` : `All ${routed.length} amounts sent to a router equal the sum of their splits` },
  ];
}
