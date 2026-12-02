/* Every change to the bank goes through one of these operations. Each one
   authorises the acting user itself, whatever the screens show or hide
   (CR-02), validates everything before it changes anything, and returns ''
   on success or the reason it was rejected. The store applies an operation to
   a copy of the state and discards the copy on rejection, so a rejected
   operation changes nothing (CR-04). */

import {
  BLOCK_MS, CONSENT_MS, RULE_MAX, SESSION_MS, TEMPLATES, VIS, View, consentState, deposit, fmtTime, isActive, isCategory, isRouter, makeNo,
  pay, stampVersion, transfer,
  type Account, type AccountType, type Bank, type FlagOutcome, type Group, type MemberRole, type Router, type RouterScope, type Rule,
  type TemplateKey, type Visibility,
} from "./core";
import { isCurrentFormat, passwords } from "./passwords";

const as = (s: Bank, uid: string) => new View({ ...s, me: uid });
const log = (s: Bank, actor: string, text: string, group?: string) => {
  s.log.push({ ts: Date.now(), actor, text, ...(group ? { group } : {}) });
};
const whole = (n: number) => Number.isSafeInteger(n) && n > 0;
const AMOUNT = "Enter an amount above ₩0, in whole won.";
const NOT_FOUND = "Not found.";
const OWNER_ONLY = "Only the group’s owner can do this.";
const name = (s: Bank, uid: string) => s.users.find((u) => u.id === uid)?.name ?? "Someone";
const NO_SUCH_USER = "No registered user has this e-mail address.";
const clientByEmail = (s: Bank, email: string) => {
  const e = email.trim().toLowerCase();
  return e ? s.users.find((u) => u.email.toLowerCase() === e && !u.admin) : undefined;
};

function uniqueNo(s: Bank, type: "spending" | "savings" | "owt" | "router") {
  for (;;) {
    const no = makeNo(type);
    if (![...s.accounts, ...s.routers].some((x) => x.no === no)) return no;
  }
}

/* ---------- FR-01, FR-02: users and sessions ---------- */

export function passwordProblem(pw: string) {
  return pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw)
    ? "The password needs at least 8 characters, with letters and digits."
    : "";
}

export function register(s: Bank, id: string, fullName: string, emailIn: string, pw: string, now = Date.now()): string {
  const n = fullName.trim();
  const email = emailIn.trim().toLowerCase();
  if (!n) return "Enter your name.";
  if (!/^\S+@\S+\.\S+$/.test(email)) return "Enter a valid e-mail address.";
  if (s.users.some((u) => u.email.toLowerCase() === email)) return "A user with this e-mail already exists.";
  const bad = passwordProblem(pw);
  if (bad) return bad;
  s.users.push({ id, name: n, email, hue: Math.floor(Math.random() * 360), created: true, hash: passwords().hash(pw) });
  s.me = id;
  s.lastSeen = now;
  log(s, id, "Registered");
  return "";
}

export const LOGIN_FAILED = "E-mail or password is incorrect.";
const blockedMsg = (until: number) =>
  `Login is blocked after five failed attempts. You can log in again on ${fmtTime(until)}.`;

/** Always records the attempt, so the caller must save the state even when this returns a message. */
export function login(s: Bank, emailIn: string, pw: string, now = Date.now()): string {
  const email = emailIn.trim().toLowerCase();
  const u = s.users.find((x) => x.email.toLowerCase() === email);
  const rec = (ok: boolean, note?: string) => {
    s.attempts.push({ ts: now, email, ok, ...(note ? { note } : {}) });
  };
  if (u?.blockedUntil && now < u.blockedUntil) {
    rec(false, "blocked");
    return blockedMsg(u.blockedUntil);
  }
  if (!u || !passwords().verify(pw, u)) {
    rec(false);
    if (u) {
      u.fails = (u.fails ?? 0) + 1;
      if (u.fails >= 5) {
        u.fails = 0;
        u.blockedUntil = now + BLOCK_MS;
        return blockedMsg(u.blockedUntil);
      }
    }
    return LOGIN_FAILED;
  }
  rec(true);
  // A password still stored in the old format is stored again in the current one.
  if (!isCurrentFormat(u)) {
    u.hash = passwords().hash(pw);
    delete u.salt;
  }
  u.fails = 0;
  delete u.blockedUntil;
  s.me = u.id;
  s.lastSeen = now;
  return "";
}

export function logout(s: Bank) {
  s.me = null;
}

/** A session ends when more than 30 minutes have passed since its previous request. */
export const sessionExpired = (s: Bank, now = Date.now()) => !!s.me && now - s.lastSeen > SESSION_MS;

/* ---------- FR-03: personal accounts ---------- */

export function openAccount(s: Bank, uid: string, id: string, type: AccountType, nameIn: string): string {
  if (type !== "spending" && type !== "savings") return "Choose spending or savings.";
  const n = nameIn.trim();
  if (!n) return "Enter a name for the account.";
  s.accounts.push({ id, type, owner: uid, name: n, no: uniqueNo(s, type), created: Date.now() });
  log(s, uid, `Opened ${type} account ${n}`);
  return "";
}

// Personal accounts by their owner, group accounts by the group's owner.
function ownedAccount(s: Bank, uid: string, aid: string): Account | undefined {
  const a = s.accounts.find((x) => x.id === aid && !x.closed);
  if (!a) return undefined;
  if (a.group) return s.groups.find((g) => g.id === a.group)?.owner === uid ? a : undefined;
  return a.owner === uid ? a : undefined;
}

export function renameAccount(s: Bank, uid: string, aid: string, nameIn: string): string {
  const a = ownedAccount(s, uid, aid);
  if (!a) return NOT_FOUND;
  const n = nameIn.trim();
  if (!n) return "Enter a name for the account.";
  log(s, uid, `Renamed account ${a.name} to ${n}`, a.group);
  a.name = n;
  return "";
}

export function closeAccount(s: Bank, uid: string, aid: string): string {
  const a = ownedAccount(s, uid, aid);
  if (!a) return NOT_FOUND;
  const why = as(s, uid).closeBlock(a);
  if (why) return why;
  a.closed = true;
  log(s, uid, `Closed account ${a.name}`, a.group);
  return "";
}

/* ---------- FR-04: group from a template ---------- */

export type GroupSetup = {
  template: TemplateKey;
  name: string;
  visibility: Visibility;
  partner?: string | undefined; // the partner's e-mail address
  share?: number | undefined;
  budgets?: { name: string; pct: number }[] | undefined;
};

export function createGroup(s: Bank, uid: string, id: string, cfg: GroupSetup): string {
  const t = TEMPLATES[cfg.template];
  if (!t) return "Choose a template.";
  if (!VIS[cfg.visibility]) return "Choose who sees contributions.";
  const gname = cfg.name.trim() || t.name;
  const budgets = cfg.budgets ?? [];
  const share = cfg.share ?? 0;
  if (cfg.template === "club") {
    if (!budgets.length || budgets.some((b) => !b.name.trim())) return "Give every budget a name.";
    if (budgets.some((b) => !Number.isInteger(b.pct) || b.pct < 0) || budgets.reduce((sum, b) => sum + b.pct, 0) !== 100)
      return "The budgets must add up to exactly 100%.";
  }
  const partner = cfg.template === "couple" ? clientByEmail(s, cfg.partner ?? "") : undefined;
  if (cfg.template === "couple") {
    if (!partner) return NO_SUCH_USER;
    if (partner.id === uid) return "Choose someone else as your partner.";
    if (!Number.isInteger(share) || share < 1 || share > 100) return "Choose a share between 1 and 100%.";
  }

  const g: Group = { id, name: gname, template: cfg.template, visibility: cfg.visibility, owner: uid, members: [], created: Date.now() };
  // The partner is offered the same rule the owner gets: this share of every income (AC-04.10).
  if (partner) g.members.push({ user: partner.id, role: "payer", state: "invited", invited: Date.now(), offerMode: "pct", offerValue: share });
  s.groups.push(g);
  const mk = (n: string, i = 0): Account => {
    const a: Account = { id: `${id}-${i}`, type: "owt", group: id, name: n, no: uniqueNo(s, "owt"), created: Date.now() };
    s.accounts.push(a);
    return a;
  };
  if (cfg.template === "club") {
    const accts = budgets.map((b, i) => mk(b.name.trim(), i));
    const club: Router = {
      id: "rt-" + id, group: id, no: uniqueNo(s, "router"), rest: accts[accts.length - 1]?.id ?? "",
      rules: accts.slice(0, -1).map((a, i) => ({ to: a.id, mode: "pct" as const, value: budgets[i]?.pct ?? 0 })).filter((r) => r.value > 0),
    };
    stampVersion(club);
    s.routers.push(club);
  } else {
    const a = mk(gname);
    if (cfg.template === "couple") {
      let rt = s.routers.find((r) => r.owner === uid);
      const sp = s.accounts.find((x) => x.owner === uid && !x.closed && x.type === "spending");
      if (!rt && sp) {
        rt = { id: "rt-" + uid, owner: uid, no: uniqueNo(s, "router"), rest: sp.id, rules: [] };
        s.routers.push(rt);
      }
      // A router that is already full keeps its rules; the group is created without one.
      if (rt && rt.rules.length < RULE_MAX) rt.rules.unshift({ to: a.id, mode: "pct", value: share });
      if (rt) stampVersion(rt);
    }
  }
  log(s, uid, `Created the group from the ${t.label} template`, id);
  return "";
}

/* ---------- FR-05: routers ---------- */

export function createRouter(s: Bank, uid: string): string {
  if (s.routers.some((r) => r.owner === uid)) return "You already have a router.";
  const sp = s.accounts.find((a) => a.owner === uid && !a.closed && a.type === "spending");
  if (!sp) return "You need a spending account first, to receive what’s left over.";
  const rt: Router = { id: "rt-" + uid, owner: uid, no: uniqueNo(s, "router"), rest: sp.id, rules: [] };
  stampVersion(rt);
  s.routers.push(rt);
  log(s, uid, "Created a router");
  return "";
}

export function createGroupRouter(s: Bank, uid: string, gid: string): string {
  const g = s.groups.find((x) => x.id === gid);
  if (!g || !as(s, uid).groupRole(uid, g)) return NOT_FOUND;
  if (g.owner !== uid) return OWNER_ONLY;
  if (s.routers.some((r) => r.group === gid)) return "This group already has a group number.";
  const first = s.accounts.find((a) => a.group === gid && !a.closed);
  if (!first) return NOT_FOUND;
  const rt: Router = { id: "rt-" + gid, group: gid, no: uniqueNo(s, "router"), rest: first.id, rules: [] };
  stampVersion(rt);
  s.routers.push(rt);
  log(s, uid, "Created a group number", gid);
  return "";
}

export const TOO_MANY_RULES = `A router can have at most ${RULE_MAX} rules.`;

/** Every save is kept as a new, timestamped version of the rules (AC-05.10). */
export function saveRouter(s: Bank, uid: string, rid: string, rulesIn: Rule[], rest: string, scopeIn?: RouterScope): string {
  const rt = s.routers.find((r) => r.id === rid);
  const v = as(s, uid);
  if (!rt) return NOT_FOUND;
  let targets: string[];
  let rests: string[];
  if (rt.group) {
    const g = v.group(rt.group);
    if (!g || !v.groupRole(uid, g)) return NOT_FOUND;
    if (g.owner !== uid) return "Only the owner can change the rules.";
    targets = rests = v.groupAccounts(g.id).map((a) => a.id);
  } else {
    if (rt.owner !== uid) return NOT_FOUND;
    rests = v.myPersonal().map((a) => a.id);
    // Accounts of the client's groups, and those groups' own routers (AC-05.12).
    targets = [...rests, ...v.myGroups().flatMap((g) => [...v.groupAccounts(g.id).map((a) => a.id), ...[v.groupRouter(g.id)?.id ?? ""].filter(Boolean)])];
  }
  if (rulesIn.length > RULE_MAX) return TOO_MANY_RULES;
  const scope = scopeIn ?? rt.scope ?? "all";
  if (scope !== "all" && scope !== "salary") return "Choose what the router applies to.";
  if (rt.group && scope === "salary") return "Only a personal router can be limited to salary.";
  if (rulesIn.some((r) => !r.to)) return "Choose an account for every rule.";
  if (rulesIn.some((r) => (r.mode !== "pct" && r.mode !== "fixed") || !whole(r.value) || (r.mode === "pct" && r.value > 100)))
    return "Every rule needs a value above zero.";
  // A rule that was already saved may stay, inactive, after its target became unavailable.
  const kept = new Set(rt.rules.map((r) => r.to));
  if (rulesIn.some((r) => !targets.includes(r.to) && !kept.has(r.to))) return "A rule points to an account you can’t send to.";
  if (!rests.includes(rest)) return rt.group ? "The remainder must go to one of the group’s accounts." : "The remainder must go to one of your personal accounts.";
  rt.rules = rulesIn.map((r) => ({ to: r.to, mode: r.mode, value: r.value }));
  rt.rest = rest;
  if (scope === "salary") rt.scope = "salary";
  else delete rt.scope;
  stampVersion(rt);
  log(s, uid, rt.group ? "Changed the group number’s split rules" : "Changed router rules", rt.group);
  return "";
}

/** Accepts the rule a group offers its members: part of every income goes to the group account. */
export function addRule(s: Bank, uid: string, to: string, mode: Rule["mode"], value: number): string {
  const v = as(s, uid);
  const a = v.acct(to);
  if (!a || a.closed || !a.group || !v.groupRole(uid, v.group(a.group))) return NOT_FOUND;
  if (!whole(value) || (mode === "pct" && value > 100)) return mode === "pct" ? "Choose a share between 1 and 100%." : AMOUNT;
  let rt = v.routerOf(uid);
  if (!rt) {
    const why = createRouter(s, uid);
    if (why) return why;
    rt = s.routers.find((r) => r.owner === uid);
  }
  if (!rt) return NOT_FOUND;
  if (rt.rules.some((r) => r.to === to)) return "Your router already sends money to this account.";
  if (rt.rules.length >= RULE_MAX) return `Your router already has ${RULE_MAX} rules, the most a router can have.`;
  rt.rules.unshift({ to, mode, value });
  stampVersion(rt);
  log(s, uid, "Changed router rules");
  return "";
}

/* ---------- FR-06: groups ---------- */

function ownedGroup(s: Bank, uid: string, gid: string): Group | string {
  const g = s.groups.find((x) => x.id === gid);
  if (!g || !as(s, uid).groupRole(uid, g)) return NOT_FOUND;
  return g.owner === uid ? g : OWNER_ONLY;
}
const roleOf = (r: string): MemberRole | null => (r === "payer" || r === "contributor" ? r : null);

export function invite(s: Bank, uid: string, gid: string, email: string, roleIn: string): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  const role = roleOf(roleIn);
  if (!role) return "Choose a role.";
  const user = clientByEmail(s, email)?.id;
  if (!user) return NO_SUCH_USER;
  if (user === g.owner || g.members.some((m) => m.user === user && (isActive(m) || m.state === "invited")))
    return "This user is already a member or invited.";
  const old = g.members.find((m) => m.user === user);
  g.members = g.members.filter((m) => m.user !== user); // a declined, left or removed user is invited again
  g.members.push({
    user, role, state: "invited", invited: Date.now(),
    ...(old?.offerMode && old.offerValue ? { offerMode: old.offerMode, offerValue: old.offerValue } : {}),
  });
  log(s, uid, `Invited ${name(s, user)} as ${role}`, gid);
  return "";
}

export function removeMember(s: Bank, uid: string, gid: string, user: string): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  const m = g.members.find((x) => x.user === user && (isActive(x) || x.state === "invited"));
  if (!m) return user === g.owner ? "The owner can’t be removed from the group." : NOT_FOUND;
  const invited = m.state === "invited";
  m.state = "removed";
  log(s, uid, invited ? `Withdrew the invitation to ${name(s, user)}` : `Removed ${name(s, user)}`, gid);
  return "";
}

export function setRole(s: Bank, uid: string, gid: string, user: string, roleIn: string): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  const role = roleOf(roleIn);
  const m = g.members.find((x) => x.user === user && isActive(x));
  if (!role || !m) return NOT_FOUND;
  m.role = role;
  log(s, uid, `Made ${name(s, user)} a ${role}`, gid);
  return "";
}

export function setVisibility(s: Bank, uid: string, gid: string, vis: Visibility): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  if (!VIS[vis]) return "Choose who sees contributions.";
  g.visibility = vis;
  log(s, uid, `Set contribution visibility to ${VIS[vis].label.toLowerCase()}`, gid);
  return "";
}

export function addGroupAccount(s: Bank, uid: string, gid: string, id: string, nameIn: string): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  const n = nameIn.trim();
  if (!n) return "Enter a name for the account.";
  s.accounts.push({ id, type: "owt", group: gid, name: n, no: uniqueNo(s, "owt"), created: Date.now() });
  log(s, uid, `Added account ${n}`, gid);
  return "";
}

/** `withRule`: on accepting, also add the rule the invitation offers to the user's own router, in the same operation. */
export function answerInvite(s: Bank, uid: string, gid: string, accept: boolean, withRule = false): string {
  const g = s.groups.find((x) => x.id === gid);
  const m = g?.members.find((x) => x.user === uid && x.state === "invited");
  if (!g || !m || g.dissolved) return NOT_FOUND;
  if (accept && withRule) {
    const to = s.accounts.find((a) => a.group === gid && !a.closed);
    if (!to || !m.offerMode || !m.offerValue) return "This invitation does not offer a rule.";
    m.state = "active"; // the rule may only point to a group the user belongs to
    const why = addRule(s, uid, to.id, m.offerMode, m.offerValue);
    if (why) {
      m.state = "invited";
      return why;
    }
  }
  m.state = accept ? "active" : "declined";
  if (accept) m.joined = Date.now();
  log(s, uid, accept ? `${name(s, uid)} accepted the invitation` : `${name(s, uid)} declined the invitation`, gid);
  return "";
}

export function leaveGroup(s: Bank, uid: string, gid: string): string {
  const g = s.groups.find((x) => x.id === gid);
  if (!g || !as(s, uid).groupRole(uid, g)) return NOT_FOUND;
  if (g.owner === uid) return "The owner can’t leave the group.";
  const m = g.members.find((x) => x.user === uid && isActive(x));
  if (m) m.state = "left";
  log(s, uid, `${name(s, uid)} left the group`, gid);
  return "";
}

/** The owner dissolves the group once every account holds ₩0: the accounts close, the history stays. */
export function dissolveGroup(s: Bank, uid: string, gid: string): string {
  const g = ownedGroup(s, uid, gid);
  if (typeof g === "string") return g;
  const v = as(s, uid);
  const why = v.dissolveBlock(g);
  if (why) return why;
  for (const a of v.groupAccounts(gid)) a.closed = true;
  for (const m of g.members) if (m.state === "invited") m.state = "removed";
  log(s, uid, "Dissolved the group", gid);
  g.dissolved = Date.now();
  return "";
}

/* ---------- FR-07, FR-08, FR-09: money ---------- */

/** `to` is an account or router id, or an account number. */
export function doTransfer(s: Bank, uid: string, fromId: string, to: string, amount: number, memo: string): string {
  if (!whole(amount)) return AMOUNT;
  const v = as(s, uid);
  const from = v.acct(fromId);
  if (!from || from.owner !== uid) return "You can only send from your own personal accounts.";
  const dest = v.target(to) ?? v.byNumber(to);
  if (!dest || (!isRouter(dest) && dest.closed)) return "No open account has this number.";
  const why = v.transferBlock(uid, from, dest, amount);
  if (why) return why;
  transfer(s, from.id, dest.id, amount, uid, memo.trim().slice(0, 60));
  return "";
}

export function doDeposit(s: Bank, uid: string, toId: string, amount: number, payer: string, memo: string, salary = false): string {
  if (!whole(amount)) return AMOUNT;
  const v = as(s, uid);
  const t = v.target(toId);
  const why = v.depositBlock(uid, t && !isRouter(t) && t.closed ? undefined : t);
  if (why || !t) return why || NOT_FOUND;
  deposit(s, t.id, amount, payer.trim() || "Cash deposit", memo.trim().slice(0, 60), uid, Date.now(), salary);
  return "";
}

export function doPay(s: Bank, uid: string, fromId: string, payee: string, ref: string, amount: number, category = ""): string {
  const v = as(s, uid);
  const a = v.acct(fromId);
  // An account the user has no access to is answered like one that does not exist.
  if (!a || (a.group ? !v.groupRole(uid, v.group(a.group)) : a.owner !== uid)) return "Choose an account.";
  if (!payee.trim()) return "Enter a payee.";
  if (!whole(amount)) return AMOUNT;
  const why = v.payBlock(uid, a, amount);
  if (why) return why;
  // A payment from a group account says what it was for.
  if (a.group && !isCategory(category)) return "Choose a category for this payment.";
  pay(s, a.id, payee.trim(), amount, uid, ref.trim().slice(0, 60), undefined, a.group && isCategory(category) ? category : undefined);
  return "";
}

/** A withdrawal is a payment to the acting user, from their own spending account only. */
export function doWithdraw(s: Bank, uid: string, fromId: string, amount: number): string {
  if (!whole(amount)) return AMOUNT;
  const v = as(s, uid);
  const a = v.acct(fromId);
  const why = v.withdrawBlock(uid, a, amount);
  if (why || !a) return why || "Choose an account.";
  pay(s, a.id, name(s, uid), amount, uid, "cash withdrawal");
  return "";
}

/* ---------- FR-11: flags ---------- */

export function flagTx(s: Bank, uid: string, id: string, txId: string, reasonIn: string): string {
  const v = as(s, uid);
  const t = v.txById(txId);
  if (!v.canFlag(uid, t)) return NOT_FOUND;
  const reason = reasonIn.trim();
  if (!reason) return "Say why this transaction is unauthorised.";
  if (s.flags.some((f) => f.tx === txId && f.state !== "resolved")) return "This transaction already has an open flag.";
  const now = Date.now();
  s.flags.push({ id, tx: txId, reporter: uid, reason, ts: now, state: "open", history: [{ ts: now, by: uid, state: "open", note: reason }] });
  log(s, uid, "Flagged a transaction as unauthorised");
  return "";
}

/* ---------- FR-12: administrator ---------- */

const ADMIN_ONLY = "Only an administrator can do this.";
const isAdmin = (s: Bank, uid: string) => !!s.users.find((u) => u.id === uid)?.admin;

/** Open -> Under review -> Resolved (confirmed or rejected); each step needs a note. */
export function moveFlag(s: Bank, uid: string, flagId: string, to: "review" | FlagOutcome, noteIn: string): string {
  if (!isAdmin(s, uid)) return ADMIN_ONLY;
  const f = s.flags.find((x) => x.id === flagId);
  if (!f) return NOT_FOUND;
  const note = noteIn.trim();
  if (!note) return "Add a note for this step.";
  const now = Date.now();
  if (to === "review" && f.state === "open") {
    f.state = "review";
    f.history.push({ ts: now, by: uid, state: "review", note });
  } else if ((to === "confirmed" || to === "rejected") && f.state === "review") {
    f.state = "resolved";
    f.outcome = to;
    f.history.push({ ts: now, by: uid, state: "resolved", outcome: to, note });
  } else return "This change of state is not possible.";
  log(s, uid, `Moved a flag to ${to}`);
  return "";
}

/* ---------- FR-13: consent ---------- */

/** Only while the flag is under review, only from its reporter or the user who made the transaction, and with a reason the client reads (AC-13.8). */
export function requestConsent(s: Bank, uid: string, id: string, flagId: string, subject: string, reasonIn = ""): string {
  if (!isAdmin(s, uid)) return ADMIN_ONLY;
  const f = s.flags.find((x) => x.id === flagId);
  if (!f) return NOT_FOUND;
  const v = as(s, uid);
  if (!v.flagSubjects(f).includes(subject)) return "Consent can only be asked from a client involved in the flag.";
  if (f.state !== "review") return "Consent can only be requested while the flag is under review.";
  const reason = reasonIn.trim();
  if (!reason) return "Say why you need to see this client’s details.";
  const now = Date.now();
  if (s.consents.some((c) => c.admin === uid && c.flag === flagId && c.subject === subject && (consentState(c, now) === "pending" || v.consentValid(uid, flagId, subject, now))))
    return "A request for this client is already pending or granted.";
  s.consents.push({ id, flag: flagId, subject, admin: uid, state: "pending", ts: now, reason });
  log(s, uid, "Requested consent to see a client’s details");
  return "";
}

export function decideConsent(s: Bank, uid: string, consentId: string, grant: boolean, now = Date.now()): string {
  const c = s.consents.find((x) => x.id === consentId && x.subject === uid);
  if (!c || consentState(c, now) !== "pending") return NOT_FOUND; // unanswered for 7 days: already denied
  c.state = grant ? "granted" : "denied";
  if (grant) c.expiresAt = now + CONSENT_MS;
  log(s, uid, grant ? "Granted consent to see personal details" : "Denied consent to see personal details");
  return "";
}

export function revokeConsent(s: Bank, uid: string, consentId: string): string {
  const c = s.consents.find((x) => x.id === consentId && x.subject === uid);
  if (!c || c.state !== "granted") return NOT_FOUND;
  c.state = "revoked";
  log(s, uid, "Revoked consent to see personal details");
  return "";
}

/** Checks the consent at the moment the details are requested, and logs the access. */
export function viewDetails(s: Bank, uid: string, flagId: string, subject: string, now = Date.now()): string {
  if (!isAdmin(s, uid)) return ADMIN_ONLY;
  if (!as(s, uid).consentValid(uid, flagId, subject, now)) return "No valid consent: the details stay masked.";
  s.access.push({ ts: now, admin: uid, subject, flag: flagId });
  return "";
}
