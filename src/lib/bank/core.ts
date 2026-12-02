import { passwords } from "./passwords";

/* FBD Bank domain model: personal accounts, groups that hold one-way transfer
   (OWT) accounts, and routers. Pure logic only; no browser APIs at module scope. */

export const STORE_KEY = "fbd-bank-demo";
export const VERSION = 5;
export const SESSION_MS = 30 * 60 * 1000; // idle time after which a session ends
export const BLOCK_MS = 24 * 60 * 60 * 1000; // login block after five failures
export const CONSENT_MS = 72 * 60 * 60 * 1000; // lifetime of a granted consent
export const DEMO_PASSWORD = "demo1234";
export const SESSION_ENDED = "Your session has ended after 30 minutes without activity. Log in again.";
export const DAY = 864e5;
export const CONSENT_ANSWER_MS = 7 * DAY; // an unanswered consent request counts as denied after this
export const PAGE_SIZE = 30;

export type AccountType = "spending" | "savings" | "owt";
export type Account = {
  id: string;
  type: AccountType;
  no: string;
  name: string;
  created: number;
  owner?: string | undefined;
  group?: string | undefined;
  closed?: boolean | undefined;
};
export type MemberRole = "payer" | "contributor";
export type Role = "owner" | MemberRole;
export type Member = {
  user: string;
  role: MemberRole;
  // A declined, left or removed user stays on record and can be invited again.
  state?: "active" | "invited" | "declined" | "left" | "removed" | undefined;
  invited?: number | undefined;
  joined?: number | undefined;
  // The router rule offered with the invitation (Couple partner): a share of every income.
  offerMode?: Rule["mode"] | undefined;
  offerValue?: number | undefined;
};
export type Visibility = "members" | "private";
export type TemplateKey = "couple" | "club" | "church" | "custom";
export type Group = {
  id: string;
  name: string;
  template: TemplateKey;
  visibility: Visibility;
  owner: string;
  members: Member[];
  created: number;
  dissolved?: number | undefined; // when the owner dissolved the group; its history stays
};
export type Rule = { to: string; mode: "pct" | "fixed"; value: number };
export const RULE_MAX = 10; // the most rules one router can hold
// "salary": only a deposit marked as salary is split; anything else goes to the remainder account.
export type RouterScope = "all" | "salary";
/** The rules as they were saved at one moment. Never changed afterwards. */
export type RouterVersion = { n: number; ts: number; rest: string; scope: RouterScope; rules: Rule[] };
export type Router = {
  id: string;
  no: string;
  rest: string;
  rules: Rule[];
  owner?: string | undefined;
  group?: string | undefined;
  scope?: RouterScope | undefined;
  versions?: RouterVersion[] | undefined;
};
export type Tx = {
  id: string;
  ts: number;
  type: "deposit" | "transfer" | "payment";
  amount: number;
  actor: string;
  from?: string | undefined;
  to?: string | undefined;
  payer?: string | undefined;
  payee?: string | undefined;
  ref?: string | undefined;
  memo?: string | undefined;
  via?: string | undefined;
  category?: PayCategory | undefined; // required for payments from a group account
  salary?: boolean | undefined; // a deposit the client marked as their salary
  rv?: number | undefined; // the rule version of the router that made this split
};
export type User = {
  id: string;
  name: string;
  email: string;
  hue: number;
  created?: boolean | undefined;
  admin?: boolean | undefined;
  salt?: string | undefined; // only on users still stored in the old format
  hash?: string | undefined; // "scrypt$<salt>$<hash>"; the password itself is never stored
  fails?: number | undefined; // consecutive failed logins
  blockedUntil?: number | undefined;
};
export type LoginAttempt = { ts: number; email: string; ok: boolean; note?: string | undefined };
export type FlagState = "open" | "review" | "resolved";
export type FlagOutcome = "confirmed" | "rejected";
export type FlagStep = { ts: number; by: string; state: FlagState; outcome?: FlagOutcome | undefined; note: string };
export type Flag = {
  id: string;
  tx: string;
  reporter: string;
  reason: string;
  ts: number;
  state: FlagState;
  outcome?: FlagOutcome | undefined;
  history: FlagStep[];
};
export type ConsentState = "pending" | "granted" | "denied" | "revoked";
export type Consent = {
  id: string;
  flag: string;
  subject: string; // the client whose details are requested
  admin: string;
  state: ConsentState;
  ts: number;
  expiresAt?: number | undefined;
  reason?: string | undefined; // why the administrator asks; shown to the client
  about?: string | undefined; // what the flag concerns; filled in for the client being asked
};
export type LogEntry = { ts: number; actor: string; text: string; group?: string | undefined };
export type AccessEntry = { ts: number; admin: string; subject: string; flag: string };
export type Period = "30" | "90" | "all";
export type Settings = { collapse: boolean; period: Period; showOut: boolean };
export type Bank = {
  v: number;
  seq: number;
  me: string | null;
  lastSeen: number; // time of the session's previous request
  settings: Settings;
  users: User[];
  accounts: Account[];
  groups: Group[];
  routers: Router[];
  tx: Tx[];
  flags: Flag[];
  consents: Consent[];
  log: LogEntry[];
  access: AccessEntry[];
  attempts: LoginAttempt[];
};
export const PAY_CATEGORIES = ["rent_and_utilities", "food", "equipment", "events", "transport", "donation", "other"] as const;
export type PayCategory = (typeof PAY_CATEGORIES)[number];
export const CATEGORY_LABEL: Record<PayCategory, string> = {
  rent_and_utilities: "Rent and utilities", food: "Food", equipment: "Equipment", events: "Events",
  transport: "Transport", donation: "Donation", other: "Other",
};
export const isCategory = (c: string | undefined): c is PayCategory => (PAY_CATEGORIES as readonly string[]).includes(c ?? "");
export type Target = Account | Router;
export const isRouter = (x: Target | null | undefined): x is Router => !!x && "rules" in x;

/* ---------- helpers ---------- */

export const won = (n: number) =>
  (n < 0 ? "−" : "") + "₩" + Math.abs(Math.round(n)).toLocaleString("en-US");
export const digits = (v: string | number) => parseInt(String(v).replace(/[^\d]/g, ""), 10) || 0;
export const fmtMoney = (v: string | number) => {
  const n = digits(v);
  return n ? n.toLocaleString("en-US") : "";
};
export const fmtDate = (ts: number) =>
  new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const fmtTime = (ts: number) =>
  new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
export const shortWon = (n: number) =>
  n >= 1e6 ? `₩${+(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `₩${Math.round(n / 1e3)}k` : won(n);
export const initials = (name: string | undefined) =>
  (name || "?")
    .split(/[\s-]+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const PREFIX = { spending: "1002", savings: "1005", owt: "3333", router: "7979" } as const;
export function makeNo(type: keyof typeof PREFIX) {
  const d = () => Math.floor(Math.random() * 10);
  return `${PREFIX[type]}-${d()}${d()}-${Array.from({ length: 7 }, d).join("")}`;
}
export const newId = (prefix: string) => prefix + Date.now().toString(36);

/* ---------- building blocks, templates, visibility ---------- */

export const TYPES: Record<
  AccountType,
  { label: string; short?: string; icon: "card" | "vault" | "funnel"; blurb?: string; rules?: string[] }
> = {
  spending: {
    label: "Spending",
    icon: "card",
    blurb: "Your everyday account. Receives deposits and transfers, pays bills, and sends money to your groups.",
    rules: ["Deposits allowed", "Anyone can send to it by number", "Payments allowed", "Only you can use it"],
  },
  savings: {
    label: "Savings",
    icon: "vault",
    blurb: "Money set aside. Filled from your own accounts or by your router, never by direct deposit.",
    rules: ["No direct deposits", "Only moves to your own spending or savings", "No payments or withdrawals", "Only you can use it"],
  },
  owt: { label: "Group account", short: "Group", icon: "funnel" },
};

export const TEMPLATES: Record<
  TemplateKey,
  { label: string; icon: "heart" | "users" | "gift" | "funnel"; visibility: Visibility; name: string; blurb: string; bullets: string[] }
> = {
  couple: {
    label: "Couple", icon: "heart", visibility: "members", name: "Our home",
    blurb: "One household account for two. Each partner’s router sends part of every income there.",
    bullets: ["One shared account", "Your partner can pay bills", "Both see who put in what"],
  },
  club: {
    label: "Club", icon: "users", visibility: "members", name: "My club",
    blurb: "Members pay dues to one club number, which splits them into budgets.",
    bullets: ["Club number with split rules", "One account per budget", "Members see who contributed most"],
  },
  church: {
    label: "Church", icon: "gift", visibility: "private", name: "Building fund",
    blurb: "A fund the congregation gives to. Each member sees only their own giving.",
    bullets: ["One fund account", "Giving stays private", "Treasurer sees every gift"],
  },
  custom: {
    label: "Custom", icon: "funnel", visibility: "members", name: "Shared pot",
    blurb: "One shared account. Choose every setting yourself.",
    bullets: ["One shared account", "Choose who sees what", "Add budgets later"],
  },
};
export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];

export const VIS: Record<Visibility, { label: string; icon: "users" | "lock"; text: string }> = {
  members: {
    label: "Members", icon: "users",
    text: "Members see every member’s contributions, ranked by total. Nobody outside the group sees anything.",
  },
  private: {
    label: "Private", icon: "lock",
    text: "Members cannot see who contributed what: each sees only their own contributions and the total. The owner and payers see every contribution.",
  },
};
export const VIS_KEYS = Object.keys(VIS) as Visibility[];

export const ROLES: Record<Role, string> = { owner: "Owner", payer: "Payer", contributor: "Contributor" };

export const FLAG_LABEL: Record<FlagState, string> = { open: "Open", review: "Under review", resolved: "Resolved" };

// "Minji Park" -> "M**** P***", "minji@example.com" -> "m****@example.com"
export const maskName = (name: string) =>
  name.split(" ").map((w) => (w[0] ?? "") + "*".repeat(Math.max(0, w.length - 1))).join(" ");
export const maskEmail = (email: string) => {
  const [local = "", domain = ""] = email.split("@");
  return `${local[0] ?? ""}****@${domain}`;
};

export const PERSONAS = [
  { id: "minji", name: "Minji Park", email: "minji@example.com", hue: 252, story: "Shares “Our home” with Joon. Her salary goes through a router that feeds the home, her savings and the church fund." },
  { id: "joon", name: "Joon Lee", email: "joon@example.com", hue: 198, story: "Minji’s partner and a payer on “Our home”. His router sends ₩800,000 of every paycheck there." },
  { id: "hana", name: "Hana Jung", email: "hana@example.com", hue: 330, story: "Treasurer of Seoul Trail Club. Dues are split into Marketing, Materials and Joint exercises." },
  { id: "jiho", name: "Ji-ho Han", email: "jiho@example.com", hue: 150, story: "Member of Seoul Trail Club. His router sends ₩30,000 of every salary to the club number. He flagged one of the club’s payments." },
  { id: "seoyeon", name: "Seo-yeon Oh", email: "seoyeon@example.com", hue: 18, story: "Payer of Seoul Trail Club. Her gear purchase was flagged, and the administrator asks for her consent." },
  { id: "choi", name: "Choi Young-ho", email: "choi@example.com", hue: 38, story: "Treasurer of Grace Church. Giving to the building fund is private; members see only their own." },
  { id: "admin", name: "Ara Shin", email: "admin@example.com", hue: 0, story: "Bank administrator. Investigates flagged transactions; clients’ personal details stay masked without their consent." },
];

/* ---------- money movement ---------- */

export const isActive = (m: Member) => (m.state || "active") === "active";

export function addTx(s: Bank, t: Omit<Tx, "id" | "ts"> & { ts?: number | undefined }): Tx {
  s.seq += 1;
  const rec: Tx = { ...t, id: "t" + s.seq, ts: t.ts ?? Date.now() };
  s.tx.push(rec);
  return rec;
}

// A rule is inactive while its target is closed, or is an account or the router
// of a group in which the router's owner is not an active member. It takes nothing.
// Only a personal router may point to a group router, so a split never goes
// deeper than two levels.
export function ruleActive(s: Bank, rt: Pick<Router, "owner">, rule: Rule) {
  const next = s.routers.find((x) => x.id === rule.to);
  if (next) {
    if (!rt.owner || !next.group) return false;
    const g = s.groups.find((x) => x.id === next.group);
    return !!g && !g.dissolved && (g.owner === rt.owner || g.members.some((m) => m.user === rt.owner && isActive(m)));
  }
  const a = s.accounts.find((x) => x.id === rule.to);
  if (!a || a.closed) return false;
  if (!rt.owner || !a.group) return true;
  const g = s.groups.find((x) => x.id === a.group);
  return !!g && (g.owner === rt.owner || g.members.some((m) => m.user === rt.owner && isActive(m)));
}

export type SplitPart = { to: string; amount: number; why: string; rest?: boolean };

// Rules are applied in order. A percentage is taken of the amount received,
// rounded down; each rule takes at most what is still left (DR-05).
// A personal router with the scope "salary only" sends anything that is not a
// salary deposit entirely to its remainder account.
export type Splittable = Pick<Router, "owner" | "rules" | "rest"> & { scope?: RouterScope | undefined };
export function splitPlan(s: Bank, rt: Splittable, amount: number, salary = true): SplitPart[] {
  let left = amount;
  const out: SplitPart[] = [];
  if (rt.owner && rt.scope === "salary" && !salary)
    return amount > 0 && rt.rest ? [{ to: rt.rest, amount, why: "Not a salary: nothing is split", rest: true }] : [];
  for (const rule of rt.rules) {
    if (!rule.to || !ruleActive(s, rt, rule)) continue;
    const a = Math.min(rule.mode === "pct" ? Math.floor((amount * rule.value) / 100) : rule.value, left);
    if (a <= 0) continue;
    out.push({ to: rule.to, amount: a, why: rule.mode === "pct" ? `${rule.value}% of ${won(amount)}` : `Fixed ${won(rule.value)} rule` });
    left -= a;
  }
  if (left > 0 && rt.rest) out.push({ to: rt.rest, amount: left, why: "Remainder", rest: true });
  return out;
}

// Records the transfers caused by an incoming amount. They carry the actor of
// the incoming amount, so a split through a group router is credited to the
// member who paid.
// Each transfer also records the rule version it applied. A share sent to a
// group's router is split again by that router, with the same actor and the
// first split as its cause; that second level is the last.
function routeIn(s: Bank, rt: Router, incoming: Tx, level = 1) {
  const ver = currentVersion(rt) ?? stampVersion(rt, incoming.ts);
  const salary = incoming.type === "deposit" && !!incoming.salary;
  splitPlan(s, rt, incoming.amount, salary).forEach((p, i) => {
    const t = addTx(s, {
      type: "transfer", from: rt.id, to: p.to, amount: p.amount,
      actor: incoming.actor, via: incoming.id, memo: p.why, ts: incoming.ts + i + 1, rv: ver.n,
    });
    const next = level === 1 ? s.routers.find((r) => r.id === p.to && !!r.group) : undefined;
    if (next) routeIn(s, next, t, 2);
  });
}

export const currentVersion = (rt: Pick<Router, "versions">) => rt.versions?.[rt.versions.length - 1];

/** Records the router's rules as a new version. Called whenever they are saved. */
export function stampVersion(rt: Router, ts = Date.now()): RouterVersion {
  const list = (rt.versions ??= []);
  const ver: RouterVersion = {
    n: (list[list.length - 1]?.n ?? 0) + 1, ts, rest: rt.rest, scope: rt.scope ?? "all",
    rules: rt.rules.map((r) => ({ to: r.to, mode: r.mode, value: r.value })),
  };
  list.push(ver);
  return ver;
}

export function deposit(s: Bank, to: string, amount: number, payer: string, memo: string, actor: string, ts = Date.now(), salary = false) {
  const t = addTx(s, { type: "deposit", to, amount, payer, memo, actor, ts, ...(salary ? { salary: true } : {}) });
  const rt = s.routers.find((r) => r.id === to);
  if (rt) routeIn(s, rt, t);
  return t;
}

export function transfer(s: Bank, from: string, to: string, amount: number, actor: string, memo: string, ts = Date.now()) {
  const t = addTx(s, { type: "transfer", from, to, amount, actor, memo, ts });
  const rt = s.routers.find((r) => r.id === to);
  if (rt) routeIn(s, rt, t);
  return t;
}

export function pay(s: Bank, from: string, payee: string, amount: number, actor: string, ref: string, ts = Date.now(), category?: PayCategory) {
  return addTx(s, { type: "payment", from, payee, ref, amount, actor, ts, ...(category ? { category } : {}) });
}

/* ---------- seed data ---------- */

// Hashing is slow on purpose, so each example user's hash (own salt) is made once and reused when the example data is put back.
const demoHashes = new Map<string, string>();
function demoHash(uid: string) {
  let h = demoHashes.get(uid);
  if (!h) demoHashes.set(uid, (h = passwords().hash(DEMO_PASSWORD)));
  return h;
}

const agoFrom = (now: number) => (d: number, h = 10) => {
  const t = new Date(now - d * DAY);
  t.setHours(h, (d * 7) % 60, 0, 0);
  return t.getTime();
};

/**
 * The example data the bank starts with and "Reset demo data" puts back:
 * the people, groups and history of `seedBase`, plus the case shown in the
 * demonstration. The club gets a payer; Ji-ho's router splits his salary
 * only and sends ₩30,000 of it to the club number, which splits it again;
 * Ji-ho has flagged a purchase by the payer, the administrator is reviewing
 * it and has asked the payer for consent.
 */
export function seed(): Bank {
  const s = seedBase();
  const ago = agoFrom(Date.now());
  const payer = s.groups.find((g) => g.id === "g-club")?.members.find((m) => m.user === "seoyeon");
  if (payer) payer.role = "payer";

  const rt: Router = { id: "rt-jiho", owner: "jiho", no: makeNo("router"), rest: "sp-jiho", scope: "salary", rules: [{ to: "rt-club", mode: "fixed", value: 30000 }] };
  stampVersion(rt, ago(120));
  s.routers.push(rt);
  for (let k = 2; k >= 0; k--) deposit(s, rt.id, 2600000, "Hangang Logistics", "Salary", "jiho", ago(k * 30 + 11, 9), true);

  const gear = pay(s, "club-mat", "Trail Gear Co", 45000, "seoyeon", "Headlamps for the night hike", ago(5), "equipment");
  const why = "This is more than the club agreed to spend on gear.";
  s.flags.push({
    id: "f-demo", tx: gear.id, reporter: "jiho", reason: why, ts: ago(3), state: "review",
    history: [
      { ts: ago(3), by: "jiho", state: "open", note: why },
      { ts: ago(2), by: "admin", state: "review", note: "Checking the purchase against the club's budget." },
    ],
  });
  // Unanswered, a request counts as denied after 7 days: this one is a day old when the data is reset.
  s.consents.push({ id: "c-demo", flag: "f-demo", subject: "seoyeon", admin: "admin", state: "pending", ts: ago(1), reason: "To confirm with you who approved this purchase." });

  s.tx.sort((a, b) => a.ts - b.ts);
  return s;
}

/** The example people, groups and three months of history, without the demonstration's case. */
export function seedBase(): Bank {
  const ago = agoFrom(Date.now());
  let r = 11;
  const rand = (min: number, max: number) => {
    r = (r * 9301 + 49297) % 233280;
    return Math.round((min + (r / 233280) * (max - min)) / 100) * 100;
  };

  const s: Bank = {
    v: VERSION, seq: 0, me: null, lastSeen: 0,
    settings: { collapse: false, period: "90", showOut: true },
    users: [
      { id: "minji", name: "Minji Park", email: "minji@example.com", hue: 252 },
      { id: "joon", name: "Joon Lee", email: "joon@example.com", hue: 198 },
      { id: "hana", name: "Hana Jung", email: "hana@example.com", hue: 330 },
      { id: "jiho", name: "Ji-ho Han", email: "jiho@example.com", hue: 150 },
      { id: "seoyeon", name: "Seo-yeon Oh", email: "seoyeon@example.com", hue: 18 },
      { id: "taemin", name: "Tae-min Yoon", email: "taemin@example.com", hue: 95 },
      { id: "choi", name: "Choi Young-ho", email: "choi@example.com", hue: 38 },
      { id: "grace", name: "Grace Moon", email: "grace@example.com", hue: 285 },
      { id: "daniel", name: "Daniel Kang", email: "daniel@example.com", hue: 172 },
      { id: "admin", name: "Ara Shin", email: "admin@example.com", hue: 0, admin: true },
    ],
    accounts: [], groups: [], routers: [], tx: [],
    flags: [], consents: [], log: [], access: [], attempts: [],
  };
  // Every example user has the same demo password, stored only as a salted hash.
  for (const u of s.users) u.hash = demoHash(u.id);

  const acc = (id: string, type: AccountType, extra: { owner?: string; group?: string; name: string }) =>
    s.accounts.push({ id, type, no: makeNo(type), created: ago(120), ...extra });
  const grp = (id: string, name: string, template: TemplateKey, owner: string, members: Member[]) =>
    s.groups.push({ id, name, template, visibility: TEMPLATES[template].visibility, owner, members, created: ago(120) });
  const contributors = (ids: string[]): Member[] => ids.map((user) => ({ user, role: "contributor" }));
  const sp = (u: string) => "sp-" + u;

  for (const u of s.users) if (!u.admin) acc(sp(u.id), "spending", { owner: u.id, name: "Everyday" });
  acc("sv-minji", "savings", { owner: "minji", name: "Rainy day" });
  acc("sv-joon", "savings", { owner: "joon", name: "Wedding fund" });

  grp("g-home", "Our home", "couple", "minji", [{ user: "joon", role: "payer" }]);
  acc("home", "owt", { group: "g-home", name: "Our home" });

  grp("g-club", "Seoul Trail Club", "club", "hana", [
    ...contributors(["minji", "jiho", "seoyeon", "taemin"]),
    { user: "joon", role: "contributor", state: "invited", invited: ago(1) },
  ]);
  acc("club-mkt", "owt", { group: "g-club", name: "Marketing" });
  acc("club-mat", "owt", { group: "g-club", name: "Materials" });
  acc("club-trips", "owt", { group: "g-club", name: "Joint exercises" });

  grp("g-church", "Grace Church", "church", "choi", contributors(["grace", "daniel", "joon", "minji"]));
  acc("church", "owt", { group: "g-church", name: "Building fund" });

  s.routers.push(
    {
      id: "rt-minji", owner: "minji", no: makeNo("router"), rest: sp("minji"),
      rules: [{ to: "home", mode: "pct", value: 30 }, { to: "sv-minji", mode: "fixed", value: 200000 }, { to: "church", mode: "fixed", value: 50000 }],
    },
    {
      id: "rt-joon", owner: "joon", no: makeNo("router"), rest: sp("joon"),
      rules: [{ to: "home", mode: "fixed", value: 800000 }, { to: "sv-joon", mode: "fixed", value: 300000 }],
    },
    {
      id: "rt-club", group: "g-club", no: makeNo("router"), rest: "club-trips",
      rules: [{ to: "club-mkt", mode: "pct", value: 20 }, { to: "club-mat", mode: "pct", value: 30 }],
    },
  );
  for (const rt of s.routers) stampVersion(rt, ago(120));

  const opening: Record<string, number> = {
    minji: 1800000, joon: 2400000, hana: 900000, jiho: 600000, seoyeon: 750000,
    taemin: 500000, choi: 1500000, grace: 1100000, daniel: 950000,
  };
  for (const [u, amt] of Object.entries(opening)) deposit(s, sp(u), amt, "Opening balance", "", u, ago(100));

  for (let k = 2; k >= 0; k--) {
    const m = k * 30;
    deposit(s, "rt-minji", 3400000, "Hanbit Design", "Salary", "minji", ago(m + 12, 9), true);
    deposit(s, "rt-joon", 3900000, "Seoul Metro", "Salary", "joon", ago(m + 12, 9), true);
    pay(s, "home", "Mapo Realty", 1150000, k % 2 ? "joon" : "minji", "Rent", ago(m + 6), "rent_and_utilities");
    pay(s, "home", "KEPCO", rand(60000, 95000), "joon", "Electricity", ago(m + 9, 20), "rent_and_utilities");
    pay(s, sp("minji"), "SK Telecom", 65000, "minji", "Phone bill", ago(m + 10, 7));
    pay(s, sp("joon"), "Spoany Gym", 89000, "joon", "Membership", ago(m + 4, 7));
    ["hana", "minji", "jiho", "seoyeon", "taemin"].forEach((u, i) =>
      transfer(s, sp(u), "rt-club", 30000, u, "Monthly dues", ago(m + 2 + i, 19)),
    );
    ([["choi", 200000], ["grace", 120000], ["daniel", 80000], ["joon", 30000]] as const).forEach(([u, a], i) =>
      transfer(s, sp(u), "church", a, u, "Offering", ago(m + 3 + i, 11)),
    );
  }
  deposit(s, "rt-minji", 600000, "Studio Ono", "Freelance logo", "minji", ago(40, 15));
  for (let d = 70; d > 0; d -= 7) pay(s, "home", "E-mart", rand(60000, 140000), d % 2 ? "minji" : "joon", "Groceries", ago(d, 18), "food");
  const shops = ["Blue Bottle", "T-money", "Kyobo Books", "Olive Young", "GS25"];
  for (let d = 85, i = 0; d > 0; d -= 4, i++)
    pay(s, sp("minji"), shops[i % shops.length] ?? "GS25", rand(4500, 38000), "minji", "", ago(d, 8));
  transfer(s, sp("jiho"), "club-mat", 50000, "jiho", "Gear fund", ago(25, 21));
  pay(s, "club-trips", "Jirisan cabin", 120000, "hana", "Deposit for October hike", ago(20), "events");
  pay(s, "club-mat", "Alpine Shop", 60000, "hana", "Ropes and first-aid kit", ago(12), "equipment");
  pay(s, "club-mkt", "Instagram ads", 40000, "hana", "Autumn recruiting", ago(9), "other");
  pay(s, "church", "Daesung Construction", 400000, "choi", "Roof repair", ago(33), "other");
  transfer(s, "sv-minji", sp("minji"), 150000, "minji", "Concert tickets", ago(15));

  s.tx.sort((a, b) => a.ts - b.ts);
  return s;
}

/* ---------- read model: everything a page asks about one state ---------- */

export const NOT_FROM_SAVINGS = "Savings can’t go straight into a group. Move the money to spending first.";
export const NOT_TO_ROUTER = "Savings can only go to your own spending or savings accounts, never to a router.";
export const CASH_ONLY_SPENDING = "Cash can only be withdrawn from your own spending account.";

// A consent request that was not answered within 7 days counts as denied. Checked whenever it is read.
export const consentState = (c: Consent, now = Date.now()): ConsentState =>
  c.state === "pending" && now - c.ts > CONSENT_ANSWER_MS ? "denied" : c.state;

export type FlowRow = {
  user: string;
  amount: number;
  count: number;
  former?: boolean;
  first?: number;
  others?: boolean;
  n?: number;
};

// Largest total first; ties go to the earliest first contribution.
export const byContribution = (x: FlowRow, y: FlowRow) =>
  y.amount - x.amount || (x.first ?? Infinity) - (y.first ?? Infinity);

export class View {
  readonly me: string;
  private bal = new Map<string, number>();

  constructor(readonly s: Bank) {
    this.me = s.me ?? "";
    for (const t of s.tx) {
      if (t.to) this.bal.set(t.to, (this.bal.get(t.to) ?? 0) + t.amount);
      if (t.from) this.bal.set(t.from, (this.bal.get(t.from) ?? 0) - t.amount);
    }
  }

  user = (id: string | undefined) => this.s.users.find((u) => u.id === id);
  acct = (id: string | undefined) => this.s.accounts.find((a) => a.id === id);
  group = (id: string | undefined) => this.s.groups.find((g) => g.id === id);
  routerById = (id: string | undefined) => this.s.routers.find((r) => r.id === id);
  routerOf = (uid: string) => this.s.routers.find((r) => r.owner === uid);
  groupRouter = (gid: string) => this.s.routers.find((r) => r.group === gid);
  groupAccounts = (gid: string) => this.s.accounts.filter((a) => a.group === gid && !a.closed);
  txById = (id: string | undefined) => this.s.tx.find((t) => t.id === id);
  // The amount received by a router that caused this transfer, or 0 when there is none to show.
  causeAmount = (t: Tx) => (t.via ? (this.txById(t.via)?.amount ?? 0) : 0);
  firstName = (id: string | undefined) => (this.user(id)?.name || "Someone").split(" ")[0] ?? "Someone";
  target = (id: string | undefined): Target | undefined => this.acct(id) || this.routerById(id);
  balance = (id: string) => this.bal.get(id) ?? 0;
  groupBalance = (gid: string) => this.groupAccounts(gid).reduce((sum, a) => sum + this.balance(a.id), 0);

  byNumber = (no: string): Target | null => {
    const d = String(no).replace(/\D/g, "");
    if (!d) return null;
    const all: Target[] = [...this.s.accounts.filter((a) => !a.closed), ...this.s.routers];
    return all.find((x) => x.no.replace(/\D/g, "") === d) || null;
  };

  /* roles and rules */

  groupRole = (uid: string, g: Group | undefined): Role | null => {
    if (!g || !uid || g.dissolved) return null;
    if (g.owner === uid) return "owner";
    const m = g.members.find((x) => x.user === uid);
    return m && isActive(m) ? m.role : null;
  };
  members = (g: Group): { user: string; role: Role }[] => [
    { user: g.owner, role: "owner" },
    ...g.members.filter(isActive).map((m) => ({ user: m.user, role: m.role as Role })),
  ];
  invitationsFor = (uid: string) =>
    this.s.groups.filter((g) => !g.dissolved && g.members.some((m) => m.user === uid && m.state === "invited"));
  isPayer = (uid: string, g: Group | undefined) => {
    const r = this.groupRole(uid, g);
    return r === "owner" || r === "payer";
  };
  seesAll = (uid: string, g: Group) => g.visibility !== "private" || this.isPayer(uid, g);

  myPersonal = () => this.s.accounts.filter((a) => a.owner === this.me && !a.closed);
  myGroups = () => this.s.groups.filter((g) => this.groupRole(this.me, g));

  // Why a transfer is not allowed, or '' when it is.
  transferBlock = (uid: string, from: Account | undefined, to: Target | null | undefined, amount = 0): string => {
    const why = this.flowBlock(uid, from, to);
    if (why || !from) return why;
    if (amount > this.balance(from.id)) return `Insufficient balance. ${from.name} has ${won(this.balance(from.id))}.`;
    return "";
  };

  // The flow rules alone: what may go where, whatever the amount.
  private flowBlock = (uid: string, from: Account | undefined, to: Target | null | undefined): string => {
    if (!from || !to) return "Choose both accounts.";
    if (from.owner !== uid) return "You can only send from your own personal accounts.";
    if (from.closed || (!isRouter(to) && to.closed)) return "This account is closed.";
    if (from.id === to.id) return "Choose two different accounts.";
    if (isRouter(to)) {
      if (to.group) {
        if (!this.groupRole(uid, this.group(to.group))) return "Only members can send to this group number.";
        return from.type === "savings" ? NOT_FROM_SAVINGS : "";
      }
      if (to.owner !== uid) return "A router only accepts money from its owner.";
      return from.type === "savings" ? NOT_TO_ROUTER : "";
    }
    if (to.type === "owt") {
      if (!this.groupRole(uid, this.group(to.group))) return "Only members can send money to a group account.";
      return from.type === "savings" ? NOT_FROM_SAVINGS : "";
    }
    if (to.type === "savings" && to.owner !== uid) return "Savings only accept money from their owner.";
    if (from.type === "savings" && to.owner !== uid) return "Savings can only be moved to your own accounts.";
    return "";
  };

  // Why a payment is not allowed, or '' when it is.
  payBlock = (uid: string, a: Account | undefined, amount = 0): string => {
    if (!a) return "Choose an account.";
    if (a.closed) return "This account is closed.";
    if (a.type === "savings") return "Payments can’t be made from savings. Transfer to spending first.";
    if (a.type === "owt") {
      if (!this.isPayer(uid, this.group(a.group)))
        return "Only the owner and payers can pay from this group. Ask the owner to make you a payer.";
    } else if (a.owner !== uid) return "You can only pay from your own accounts.";
    if (amount > this.balance(a.id)) return `Insufficient balance. ${a.name} has ${won(this.balance(a.id))}.`;
    return "";
  };

  // Why cash cannot be withdrawn, or '' when it can: only from the user's own spending account.
  withdrawBlock = (uid: string, a: Account | undefined, amount = 0): string => {
    if (!a) return "Choose an account.";
    if (a.type !== "spending" || a.owner !== uid) return CASH_ONLY_SPENDING;
    if (a.closed) return "This account is closed.";
    if (amount > this.balance(a.id)) return `Insufficient balance. ${a.name} has ${won(this.balance(a.id))}.`;
    return "";
  };

  // Why a group cannot be dissolved, or '' when it can: every account must hold ₩0.
  dissolveBlock = (g: Group): string => {
    const accts = this.groupAccounts(g.id);
    if (accts.some((a) => this.balance(a.id) !== 0)) return "Every account of the group must hold ₩0 before the group can be dissolved.";
    if (accts.some((a) => this.openFlagOn(a.id))) return "A transaction on one of the group’s accounts has an open dispute flag.";
    return "";
  };

  // Why an account cannot be closed, or '' when it can.
  closeBlock = (a: Account): string => {
    if (this.balance(a.id) !== 0) return "Only an account with a balance of ₩0 can be closed.";
    const used = (r: Router) => r.rest === a.id || r.rules.some((x) => x.to === a.id);
    if (a.group) {
      const rt = this.groupRouter(a.group);
      if (rt && used(rt)) return "The group number’s rules or remainder point to this account. Change them first.";
      if (this.groupAccounts(a.group).length <= 1) return "A group needs at least one account.";
    } else if (this.s.routers.some(used)) return "A router rule or remainder points to this account. Change the router first.";
    if (this.openFlagOn(a.id)) return "A transaction on this account has an open dispute flag.";
    return "";
  };

  /* flags, consent and the administrator's view */

  isAdmin = (uid: string) => !!this.user(uid)?.admin;
  // The flag to show for a transaction: the unresolved one, else the latest.
  flagOf = (txId: string) => {
    const all = this.s.flags.filter((f) => f.tx === txId);
    return all.find((f) => f.state !== "resolved") ?? all[all.length - 1];
  };
  openFlagOn = (accountId: string) =>
    this.s.flags.some((f) => {
      if (f.state === "resolved") return false;
      const t = this.txById(f.tx);
      return !!t && (t.from === accountId || t.to === accountId);
    });
  // The owner of a personal account, or any active member of the group, may flag.
  // An administrator may open a flag on any transaction (AC-12.7).
  canFlag = (uid: string, t: Tx | undefined) => {
    if (!t || !uid) return false;
    if (this.isAdmin(uid)) return true;
    return [t.from, t.to].some((id) => {
      const x = this.target(id);
      if (!x) return false;
      return x.group ? !!this.groupRole(uid, this.group(x.group)) : x.owner === uid;
    });
  };
  consentValid = (adminId: string, flagId: string, subject: string, now = Date.now()) =>
    this.s.consents.some(
      (c) => c.admin === adminId && c.flag === flagId && c.subject === subject && c.state === "granted" && !!c.expiresAt && now < c.expiresAt,
    );
  // The clients involved in a flag: its reporter and the acting user of the flagged transaction.
  flagSubjects = (f: Flag) =>
    [...new Set([f.reporter, this.txById(f.tx)?.actor].filter((x): x is string => !!x && !this.isAdmin(x)))];
  ownerOf = (id: string | undefined) => {
    const x = this.target(id);
    return x ? (x.group ? this.group(x.group)?.owner : x.owner) : undefined;
  };
  adminSearch = (q: { from?: number | undefined; to?: number | undefined; user?: string | undefined }) =>
    this.s.tx
      .filter((t) => (q.from === undefined || t.ts >= q.from) && (q.to === undefined || t.ts <= q.to))
      .filter((t) => {
        if (!q.user) return true;
        const owns = (id: string | undefined) => !!id && this.target(id)?.owner === q.user;
        return t.actor === q.user || owns(t.from) || owns(t.to);
      })
      .sort((a, b) => b.ts - a.ts);

  // Why a deposit is not allowed, or '' when it is.
  depositBlock = (uid: string, t: Target | undefined): string => {
    if (!t) return "Choose where the money lands.";
    if (isRouter(t)) return t.owner === uid ? "" : "You can only deposit to your own router.";
    if (t.type === "savings") return "Savings can’t receive deposits directly. Deposit to spending or your router instead.";
    if (t.type === "owt") return "Group accounts can’t receive deposits directly, so every won can be traced to a member.";
    return t.owner === uid ? "" : "You can only deposit to your own accounts.";
  };

  // Label for an account or router, seen from the current user.
  label = (id: string | undefined): string => {
    const rt = this.routerById(id);
    if (rt) {
      if (rt.group) {
        const g = this.group(rt.group);
        return `${g?.name ?? "Group"} · ${g?.template === "club" ? "club" : "group"} number`;
      }
      return rt.owner === this.me ? "Your router" : `${this.firstName(rt.owner)}’s router`;
    }
    const a = this.acct(id);
    if (!a) return "Closed account";
    if (a.group) {
      const g = this.group(a.group);
      return !g || a.name === g.name ? a.name : `${g.name} · ${a.name}`;
    }
    return a.owner === this.me ? a.name : `${a.name} · ${this.firstName(a.owner)}`;
  };

  kindOf = (x: Target) =>
    isRouter(x) ? (x.group ? "split between its accounts" : "Router") : TYPES[x.type].short || TYPES[x.type].label;

  split = (rt: Splittable, amount: number, salary = true) => splitPlan(this.s, rt, amount, salary);

  transferTargets = (): Target[] => {
    const list: (Target | undefined)[] = [
      ...this.myPersonal(),
      this.routerOf(this.me),
      ...this.myGroups().flatMap((g) => [this.groupRouter(g.id), ...this.groupAccounts(g.id)]),
    ];
    return [...new Set(list.filter((x): x is Target => !!x))];
  };

  fedBy = (id: string) => {
    const rt = this.routerOf(this.me);
    if (!rt) return "";
    const i = rt.rules.findIndex((x) => x.to === id);
    const r = rt.rules[i];
    if (r) return r.mode === "pct" ? `${r.value}% of your income` : `${won(r.value)} per income`;
    return rt.rest === id ? "Router remainder" : "";
  };

  ruleText = (rt: Router | undefined, id: string) => {
    if (!rt) return "";
    const r = rt.rules.find((x) => x.to === id);
    if (r) return r.mode === "pct" ? `${r.value}% split` : `${won(r.value)} split`;
    return rt.rest === id ? "Remainder" : "";
  };

  groupNumber = (g: Group) => this.groupRouter(g.id)?.no || this.groupAccounts(g.id)[0]?.no || "";

  inflow30 = (ids: Set<string>) => {
    const since = Date.now() - 30 * DAY;
    return this.s.tx
      .filter((t) => t.ts >= since && t.type === "transfer" && !!t.to && ids.has(t.to) && !(t.from && ids.has(t.from)))
      .reduce((sum, t) => sum + t.amount, 0);
  };

  // History of a set of accounts. Transfers between two accounts in the set
  // (a group router filling its own subaccounts) are left out, so every entry
  // is either money in (it arrives in the set) or money out (it leaves it).
  // A router split is money in for the account it reaches and money out for the router.
  activity = (ids: Set<string>, filter: "all" | "in" | "out", period: Period = "all") => {
    const has = (id: string | undefined) => !!id && ids.has(id);
    const since = period === "all" ? 0 : Date.now() - Number(period) * DAY;
    return this.s.tx
      .filter((t) => t.ts >= since)
      .filter((t) => (has(t.to) || has(t.from)) && !(has(t.to) && has(t.from)))
      .filter((t) => filter === "all" || (filter === "in" ? has(t.to) : has(t.from)))
      .sort((a, b) => b.ts - a.ts);
  };

  groupFlows = (g: Group, period: Period) => {
    const since = period === "all" ? 0 : Date.now() - Number(period) * DAY;
    const ids = new Set(this.groupAccounts(g.id).map((a) => a.id));
    const by = new Map<string, FlowRow>(this.members(g).map((m) => [m.user, { user: m.user, amount: 0, count: 0 }]));
    const counted = new Set<string>();
    let out = 0;
    let outCount = 0;
    for (const t of this.s.tx) {
      if (t.ts < since) continue;
      if (t.type === "transfer" && t.to && ids.has(t.to) && !(t.from && ids.has(t.from))) {
        let e = by.get(t.actor);
        if (!e) {
          e = { user: t.actor, amount: 0, count: 0, former: true };
          by.set(t.actor, e);
        }
        if (e.first === undefined || e.first > t.ts) e.first = t.ts;
        e.amount += t.amount;
        const key = t.via || t.id; // a split counts as one contribution
        if (!counted.has(key)) {
          counted.add(key);
          e.count += 1;
        }
      } else if (t.type === "payment" && t.from && ids.has(t.from)) {
        out += t.amount;
        outCount += 1;
      }
    }
    return { rows: [...by.values()], out, outCount };
  };

  // "You" and everyone else folded into one row, for private groups.
  collapseRows = (rows: FlowRow[]): FlowRow[] => {
    const mine = rows.find((r) => r.user === this.me) || { user: this.me, amount: 0, count: 0 };
    const rest = rows.filter((r) => r.user !== this.me);
    return [
      mine,
      {
        user: "", others: true, n: rest.length,
        amount: rest.reduce((sum, r) => sum + r.amount, 0),
        count: rest.reduce((sum, r) => sum + r.count, 0),
      },
    ];
  };
}
