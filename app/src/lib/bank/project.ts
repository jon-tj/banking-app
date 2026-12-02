/* What one user may see of the bank. The server sends only this, so no
   endpoint returns a group, an account or personal details to someone
   without access (AC-10.7, AC-13.6). Pure, so it is covered by tests. */

import {
  View, consentState, fmtDate, isActive, isRouter, maskEmail, maskName, won,
  type Account, type Bank, type Group, type Router, type Tx, type User,
} from "./core";

const publicUser = (u: User, withEmail: boolean): User => ({
  id: u.id, name: u.name, email: withEmail ? u.email : "", hue: u.hue,
  ...(u.created ? { created: true } : {}),
  ...(u.admin ? { admin: true } : {}),
});

const EMPTY = { flags: [], consents: [], log: [], access: [], attempts: [] };

export function project(s: Bank, uid: string): Bank | null {
  const me = s.users.find((u) => u.id === uid);
  if (!me) return null;
  const base = { v: s.v, seq: 0, me: uid, lastSeen: Date.now(), settings: s.settings };

  // Administrator: every transaction, with clients' personal details masked.
  if (me.admin) {
    return {
      ...base,
      users: s.users.map((u) => (u.id === uid ? publicUser(u, true) : { ...publicUser(u, false), name: maskName(u.name), email: maskEmail(u.email) })),
      accounts: s.accounts,
      groups: s.groups,
      routers: s.routers,
      tx: s.tx.map((t) => (t.ref === "cash withdrawal" && t.payee ? { ...t, payee: maskName(t.payee) } : t)),
      flags: s.flags,
      consents: s.consents.map((c) => ({ ...c, state: consentState(c) })),
      log: [],
      access: s.access,
      attempts: [],
    };
  }

  const v = new View({ ...s, me: uid });
  const active = s.groups.filter((g) => v.groupRole(uid, g));
  const activeIds = new Set(active.map((g) => g.id));
  const invited = s.groups.filter((g) => !activeIds.has(g.id) && g.members.some((m) => m.user === uid && m.state === "invited"));
  // Groups whose contributors stay anonymous to this user.
  const hiddenGroups = new Set(active.filter((g) => !v.seesAll(uid, g)).map((g) => g.id));

  const accounts = new Map<string, Account>();
  const routers = new Map<string, Router>();
  const groups = new Map<string, Group>();
  const users = new Map<string, User>([[uid, publicUser(me, true)]]);
  const addUser = (id: string | undefined, withEmail = false) => {
    const u = id ? s.users.find((x) => x.id === id) : undefined;
    if (u && (!users.has(u.id) || withEmail)) users.set(u.id, publicUser(u, withEmail || !!users.get(u.id)?.email));
  };

  for (const a of s.accounts) if (a.owner === uid || (a.group && activeIds.has(a.group))) accounts.set(a.id, a);
  for (const r of s.routers) if (r.owner === uid || (r.group && activeIds.has(r.group))) routers.set(r.id, r);
  const own = new Set([...accounts.keys(), ...routers.keys()]);
  const has = (id: string | undefined) => !!id && own.has(id);

  for (const g of active) {
    const owner = g.owner === uid;
    // The rule offered with an invitation is between the owner and the invited user.
    groups.set(g.id, owner ? g : { ...g, members: g.members.filter(isActive).map((m) => (m.user === uid ? m : { ...m, offerMode: undefined, offerValue: undefined })) });
    addUser(g.owner, true);
    for (const m of g.members) if (owner || isActive(m)) addUser(m.user, true);
  }
  for (const g of invited) {
    groups.set(g.id, { ...g, members: g.members.filter((m) => m.user === uid) });
    addUser(g.owner);
  }

  // Counterparties appear by name only: no number, no balance, no rules.
  const stub = (id: string | undefined) => {
    if (!id || own.has(id) || accounts.has(id) || routers.has(id)) return;
    const x = s.accounts.find((a) => a.id === id) ?? s.routers.find((r) => r.id === id);
    if (!x) return;
    if (isRouter(x)) routers.set(x.id, { id: x.id, no: "", rest: "", rules: [], owner: x.owner, group: x.group });
    else accounts.set(x.id, { id: x.id, type: x.type, name: x.name, no: "", created: 0, owner: x.owner, group: x.group, closed: x.closed });
    addUser(x.owner);
    const g = x.group ? s.groups.find((y) => y.id === x.group) : undefined;
    if (g && !groups.has(g.id)) groups.set(g.id, { id: g.id, name: g.name, template: g.template, visibility: g.visibility, owner: "", members: [], created: 0 });
  };

  const tx: Tx[] = [];
  const causes = new Set<string>();
  // Looked up once per transaction, so indexed: the ledger may hold many thousands of entries (NFR-01).
  const txById = new Map(s.tx.map((t) => [t.id, t]));
  const groupIds = new Map<string, string | undefined>([...s.accounts, ...s.routers].map((x) => [x.id, x.group]));
  const groupOf = (id: string | undefined) => (id ? groupIds.get(id) : undefined);
  for (const t of s.tx) {
    if (!has(t.to) && !has(t.from)) continue;
    const g = t.type === "transfer" && has(t.to) ? groupOf(t.to) : undefined;
    const cause = t.via ? txById.get(t.via) : undefined;
    if (g && hiddenGroups.has(g) && t.actor !== uid && !has(t.from)) {
      // Another member's contribution to a private group: amount and date only.
      const { from: _from, via: _via, ...rest } = t;
      tx.push({ ...rest, actor: "", ...(cause && has(cause.to) ? { via: cause.id } : {}) });
      continue;
    }
    if (g && hiddenGroups.has(g) && t.actor !== uid) {
      // The same, split by the group's own number.
      tx.push({ ...t, actor: "" });
      continue;
    }
    tx.push(t);
    addUser(t.actor);
    stub(t.from);
    stub(t.to);
    if (cause && !has(cause.to) && !has(cause.from)) causes.add(cause.id);
  }
  // The amount that caused a router split is shown as a cause, without its details.
  for (const id of causes) {
    const c = txById.get(id);
    if (!c) continue;
    tx.push({ id: c.id, ts: c.ts, type: c.type, amount: 0, actor: c.actor, to: c.to, memo: c.memo });
    stub(c.to);
  }

  const about = (flagId: string) => {
    const f = s.flags.find((x) => x.id === flagId);
    const t = f ? s.tx.find((x) => x.id === f.tx) : undefined;
    return t ? `A ${t.type} of ${won(t.amount)} on ${fmtDate(t.ts)}` : "A flagged transaction";
  };

  return {
    ...base,
    ...EMPTY,
    users: [...users.values()],
    accounts: [...accounts.values()],
    groups: [...groups.values()],
    routers: [...routers.values()],
    tx,
    // Your own flags in full. A flag on a group's account is shown to its members
    // as a state only: nobody but the reporter and the administrator learns who raised it or why.
    flags: s.flags.flatMap((f) => {
      if (f.reporter === uid) return [f];
      const t = txById.get(f.tx);
      const shared = !!t && [t.from, t.to].some((id) => has(id) && !!groupOf(id));
      return shared ? [{ id: f.id, tx: f.tx, reporter: "", reason: "", ts: f.ts, state: f.state, ...(f.outcome ? { outcome: f.outcome } : {}), history: [] }] : [];
    }),
    consents: s.consents.filter((c) => c.subject === uid).map((c) => ({ ...c, state: consentState(c), about: about(c.flag) })),
    log: s.log.filter((l) => l.group && activeIds.has(l.group)),
    access: s.access.filter((a) => a.subject === uid),
  };
}
