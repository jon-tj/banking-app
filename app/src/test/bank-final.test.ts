/* The final requirements: money rules 1 to 8, the per-collection storage,
   and the two server-side guarantees (no lost update, no acting on someone
   else's account). */

import { describe, expect, it } from "vitest";

import { CONSENT_ANSWER_MS, DAY, PAY_CATEGORIES, View, consentState, seedBase as seed, type Bank } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { project } from "@/lib/bank/project";
import { parseOp, runOp } from "@/lib/bank/run";
import { TABLES, bankStore, changedRows, fromRows, toRows, type Backend, type Changes, type Row, type Table } from "@/lib/bank/storage";

const view = (s: Bank, me: string) => new View({ ...s, me });
const bal = (s: Bank, id: string) => view(s, "").balance(id);
const tick = () => new Promise((r) => setTimeout(r, Math.random() * 3));

/** Stands in for the database: tables of rows and a version, written all or nothing like bank_apply. */
function memoryBackend(admins = ["admin"]) {
  const tables = Object.fromEntries(TABLES.map((t) => [t, new Map<string, Row>()])) as Record<Table, Map<string, Row>>;
  let version: number | null = null;
  let seq = 0;
  const writes: Changes[] = [];
  const backend: Backend = {
    async load() {
      await tick();
      if (version === null) return null;
      const copy = Object.fromEntries(TABLES.map((t) => [t, [...tables[t].values()].map((r) => ({ ...r }))])) as Record<Table, Row[]>;
      return { version, seq, admins, tables: copy };
    },
    async apply(expected, nextSeq, changes) {
      await tick();
      if (expected < 0 ? version !== null : version !== expected) return false;
      version = expected < 0 ? 0 : expected + 1;
      seq = nextSeq;
      for (const t of TABLES) {
        for (const id of changes[t]?.del ?? []) tables[t].delete(id);
        for (const r of changes[t]?.put ?? []) tables[t].set(r.id, { ...r });
      }
      writes.push(changes);
      return true;
    },
  };
  return { backend, tables, writes, version: () => version };
}
const store = (first: () => Bank = seed) => {
  const m = memoryBackend();
  return { ...m, ...bankStore(m.backend, first) };
};

describe("1. deposits have no upper limit", () => {
  it("accepts any positive whole amount and nothing else", () => {
    const s = seed();
    for (const ok of [1, 10_000_000, 10_000_001, 999_999_999_999]) expect(ops.doDeposit(s, "minji", "sp-minji", ok, "X", "")).toBe("");
    for (const bad of [0, -1000, 0.5, Infinity]) expect(ops.doDeposit(s, "minji", "sp-minji", bad, "X", "")).not.toBe("");
  });
});

describe("2. savings send only to the owner's own spending or savings", () => {
  it("allows own spending and own savings, and rejects every router and everything else", () => {
    const s = seed();
    ops.openAccount(s, "minji", "sv2", "savings", "Trips");
    expect(ops.doTransfer(s, "minji", "sv-minji", "sp-minji", 1000, "")).toBe("");
    expect(ops.doTransfer(s, "minji", "sv-minji", "sv2", 1000, "")).toBe("");
    const before = JSON.stringify(s.tx);
    for (const to of ["rt-minji", "rt-club", "rt-joon", "home", "club-mat", "sp-joon", "sv-joon"])
      expect(ops.doTransfer(s, "minji", "sv-minji", to, 1000, ""), to).not.toBe("");
    expect(ops.doTransfer(s, "minji", "sv-minji", s.routers.find((r) => r.id === "rt-minji")!.no, 1000, "")).toContain("never to a router");
    expect(JSON.stringify(s.tx)).toBe(before);
    expect(ops.doTransfer(s, "minji", "sp-minji", "rt-minji", 1000, "")).toBe(""); // spending may still feed the router
  });
});

describe("3. cash only from the user's own spending account", () => {
  it("rejects savings, group accounts and other users' accounts, even for a payer or owner", () => {
    const s = seed();
    expect(ops.doWithdraw(s, "minji", "sp-minji", 10000)).toBe("");
    expect(s.tx.at(-1)).toMatchObject({ type: "payment", from: "sp-minji", ref: "cash withdrawal", payee: "Minji Park" });
    const before = JSON.stringify(s.tx);
    for (const [uid, from] of [["minji", "sv-minji"], ["minji", "home"], ["joon", "home"], ["hana", "club-mat"], ["minji", "sp-joon"], ["minji", "nope"]] as const)
      expect(ops.doWithdraw(s, uid, from, 1000), `${uid} from ${from}`).not.toBe("");
    expect(ops.doWithdraw(s, "minji", "sp-minji", 0)).not.toBe("");
    expect(JSON.stringify(s.tx)).toBe(before);
  });
});

describe("4. any active member may flag; the owner does not learn who", () => {
  const setup = () => {
    const s = seed();
    ops.doPay(s, "hana", "club-mat", "Gear Co", "", 5000, "equipment");
    return { s, tx: s.tx.at(-1)!.id };
  };
  it("lets a contributor flag, and keeps invited users and outsiders out", () => {
    const { s, tx } = setup();
    expect(ops.flagTx(s, "joon", "f0", tx, "no")).not.toBe(""); // invited
    expect(ops.flagTx(s, "grace", "f0", tx, "no")).not.toBe(""); // not in the group
    expect(ops.flagTx(s, "jiho", "f1", tx, "I did not agree to this")).toBe("");
    ops.leaveGroup(s, "minji", "g-club");
    expect(view(s, "minji").canFlag("minji", s.tx.find((t) => t.id === tx))).toBe(false); // left
  });
  it("sends the owner and other members the flag's state without the reporter or the reason", () => {
    const { s, tx } = setup();
    ops.flagTx(s, "jiho", "f1", tx, "I did not agree to this");
    ops.moveFlag(s, "admin", "f1", "review", "Asking the treasurer");
    for (const uid of ["hana", "minji"]) {
      const seen = project(s, uid)!;
      expect(seen.flags).toEqual([expect.objectContaining({ id: "f1", tx, state: "review", reporter: "", reason: "", history: [] })]);
      const out = JSON.stringify(seen.flags) + JSON.stringify(seen.log);
      expect(out).not.toContain("jiho");
      expect(out).not.toContain("I did not agree");
    }
    expect(project(s, "jiho")!.flags[0]).toMatchObject({ reporter: "jiho", reason: "I did not agree to this" });
    expect(project(s, "grace")!.flags).toEqual([]);
  });
});

describe("5. payments from a group account need a category", () => {
  it("accepts exactly the seven categories and records the one chosen", () => {
    expect([...PAY_CATEGORIES]).toEqual(["rent_and_utilities", "food", "equipment", "events", "transport", "donation", "other"]);
    const s = seed();
    const n = s.tx.length;
    for (const bad of ["", "snacks", "Food"]) expect(ops.doPay(s, "hana", "club-mat", "Shop", "", 1000, bad), bad).toContain("category");
    expect(ops.doPay(s, "hana", "club-mat", "Shop", "", 1000)).toContain("category");
    expect(s.tx.length).toBe(n);
    for (const c of PAY_CATEGORIES) expect(ops.doPay(s, "hana", "club-mat", "Shop", "", 100, c)).toBe("");
    expect(s.tx.slice(n).map((t) => t.category)).toEqual([...PAY_CATEGORIES]);
  });
  it("needs none for a personal account, and stores none there", () => {
    const s = seed();
    expect(ops.doPay(s, "minji", "sp-minji", "Shop", "", 1000)).toBe("");
    expect(ops.doPay(s, "minji", "sp-minji", "Shop", "", 1000, "food")).toBe("");
    expect(s.tx.slice(-2).every((t) => t.category === undefined)).toBe(true);
  });
  it("is required through the server's argument check too", () => {
    expect(() => parseOp({ name: "pay", args: ["club-mat", "Shop", "", 1000] })).toThrow();
  });
});

describe("6. dissolving a group", () => {
  const empty = (s: Bank) => {
    for (const id of ["club-mkt", "club-mat", "club-trips"]) ops.doPay(s, "hana", id, "Final bill", "", bal(s, id), "other");
  };
  it("is refused while any account holds money, and for anyone but the owner", () => {
    const s = seed();
    expect(ops.dissolveGroup(s, "hana", "g-club")).toContain("₩0");
    empty(s);
    ops.doTransfer(s, "jiho", "sp-jiho", "club-mat", 1, "");
    expect(ops.dissolveGroup(s, "hana", "g-club")).toContain("₩0");
    ops.doPay(s, "hana", "club-mat", "Final bill", "", 1, "other");
    expect(ops.dissolveGroup(s, "jiho", "g-club")).not.toBe("");
    expect(ops.dissolveGroup(s, "grace", "g-club")).not.toBe("");
    expect(s.groups.find((g) => g.id === "g-club")!.dissolved).toBeUndefined();
  });
  it("closes the accounts, keeps the history, and stops all further use", () => {
    const s = seed();
    empty(s);
    const history = s.tx.filter((t) => ["club-mkt", "club-mat", "club-trips", "rt-club"].some((id) => t.to === id || t.from === id));
    expect(ops.dissolveGroup(s, "hana", "g-club")).toBe("");
    expect(s.accounts.filter((a) => a.group === "g-club").every((a) => a.closed)).toBe(true);
    expect(s.tx.filter((t) => history.includes(t))).toHaveLength(history.length);
    expect(s.log.at(-1)).toMatchObject({ actor: "hana", group: "g-club", text: "Dissolved the group" });
    expect(ops.doTransfer(s, "jiho", "sp-jiho", "rt-club", 1000, "")).not.toBe("");
    expect(ops.doTransfer(s, "jiho", "sp-jiho", "club-mat", 1000, "")).not.toBe("");
    expect(ops.invite(s, "hana", "g-club", "choi@example.com", "payer")).not.toBe("");
    expect(ops.answerInvite(s, "joon", "g-club", true)).not.toBe(""); // the pending invitation went with the group
    expect(ops.dissolveGroup(s, "hana", "g-club")).not.toBe("");
    expect(view(s, "jiho").myGroups().some((g) => g.id === "g-club")).toBe(false);
  });
});

describe("7. membership states", () => {
  const state = (s: Bank, gid: string, user: string) => s.groups.find((g) => g.id === gid)!.members.find((m) => m.user === user)?.state;
  it("moves through invited, active, declined, left and removed, and each ended state can be invited again", () => {
    const s = seed();
    expect(state(s, "g-club", "joon")).toBe("invited");
    ops.answerInvite(s, "joon", "g-club", false);
    expect(state(s, "g-club", "joon")).toBe("declined");
    expect(ops.invite(s, "hana", "g-club", "joon@example.com", "payer")).toBe("");
    ops.answerInvite(s, "joon", "g-club", true);
    expect(state(s, "g-club", "joon")).toBe("active");
    expect(ops.invite(s, "hana", "g-club", "joon@example.com", "payer")).not.toBe(""); // already a member

    expect(ops.leaveGroup(s, "joon", "g-club")).toBe("");
    expect(state(s, "g-club", "joon")).toBe("left");
    expect(ops.doTransfer(s, "joon", "sp-joon", "club-mat", 1000, "")).not.toBe("");
    expect(ops.invite(s, "hana", "g-club", "joon@example.com", "contributor")).toBe("");
    expect(state(s, "g-club", "joon")).toBe("invited");
    ops.answerInvite(s, "joon", "g-club", true);

    expect(ops.removeMember(s, "hana", "g-club", "joon")).toBe("");
    expect(state(s, "g-club", "joon")).toBe("removed");
    expect(view(s, "joon").groupRole("joon", s.groups.find((g) => g.id === "g-club"))).toBeNull();
    expect(ops.removeMember(s, "hana", "g-club", "joon")).not.toBe(""); // nothing left to remove
    expect(ops.invite(s, "hana", "g-club", "joon@example.com", "contributor")).toBe("");
    expect(s.groups.find((g) => g.id === "g-club")!.members.filter((m) => m.user === "joon")).toHaveLength(1);
  });
  it("shows former members to the owner only", () => {
    const s = seed();
    ops.leaveGroup(s, "jiho", "g-club");
    expect(project(s, "hana")!.groups.find((g) => g.id === "g-club")!.members.find((m) => m.user === "jiho")?.state).toBe("left");
    expect(project(s, "minji")!.groups.find((g) => g.id === "g-club")!.members.some((m) => m.user === "jiho")).toBe(false);
    // The leaver keeps his own history; of the group he is sent the name only.
    expect(project(s, "jiho")!.groups.find((g) => g.id === "g-club")).toMatchObject({ owner: "", members: [] });
    expect(project(s, "jiho")!.accounts.filter((a) => a.group === "g-club").every((a) => a.no === "")).toBe(true);
  });
});

describe("8. a consent request unanswered for 7 days counts as denied", () => {
  const t0 = Date.now();
  const setup = () => {
    const s = seed();
    ops.doPay(s, "hana", "club-mat", "Gear Co", "", 5000, "equipment");
    ops.flagTx(s, "jiho", "f1", s.tx.at(-1)!.id, "Unknown shop");
    ops.moveFlag(s, "admin", "f1", "review", "Looking");
    ops.requestConsent(s, "admin", "c1", "f1", "jiho", "To verify the report");
    s.consents[0]!.ts = t0;
    return s;
  };
  it("is still pending at exactly 7 days and denied just after, without anything being written", () => {
    const s = setup();
    expect(CONSENT_ANSWER_MS).toBe(7 * DAY);
    expect(consentState(s.consents[0]!, t0 + 7 * DAY)).toBe("pending");
    expect(consentState(s.consents[0]!, t0 + 7 * DAY + 1)).toBe("denied");
    expect(s.consents[0]!.state).toBe("pending"); // decided when read, not by a job
  });
  it("can no longer be granted, is shown as denied, and the administrator may ask again", () => {
    const s = setup();
    s.consents[0]!.ts = Date.now() - 7 * DAY - 1000;
    expect(project(s, "jiho")!.consents[0]!.state).toBe("denied");
    expect(project(s, "admin")!.consents[0]!.state).toBe("denied");
    expect(ops.decideConsent(s, "jiho", "c1", true)).not.toBe("");
    expect(ops.viewDetails(s, "admin", "f1", "jiho")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c2", "f1", "jiho", "To verify the report")).toBe("");
  });
  it("can be granted on the last day", () => {
    const s = setup();
    expect(ops.requestConsent(s, "admin", "c2", "f1", "jiho", "To verify the report")).not.toBe(""); // still pending
    expect(ops.decideConsent(s, "jiho", "c1", true, t0 + 7 * DAY)).toBe("");
  });
});

describe("9. storage: one table per collection", () => {
  const busy = () => {
    const s = seed();
    ops.doPay(s, "hana", "club-mat", "Gear Co", "", 5000, "equipment");
    ops.flagTx(s, "jiho", "f1", s.tx.at(-1)!.id, "Unknown shop");
    ops.moveFlag(s, "admin", "f1", "review", "Looking");
    ops.requestConsent(s, "admin", "c1", "f1", "jiho", "To verify the report");
    ops.decideConsent(s, "jiho", "c1", true);
    ops.viewDetails(s, "admin", "f1", "jiho");
    ops.login(s, "minji@example.com", "wrong");
    ops.leaveGroup(s, "jiho", "g-club");
    ops.closeAccount(s, "hana", "nope");
    s.me = null;
    s.lastSeen = 0;
    return s;
  };
  it("has the twelve collections, and the rule versions of the routers", () => {
    expect([...TABLES]).toEqual(["users", "accounts", "groups", "memberships", "routers", "router_rules", "router_versions", "transactions", "flags", "flag_notes", "consents", "audit_log", "login_attempts"]);
  });
  it("loads the rows back into the same Bank object", () => {
    const s = busy();
    const rows = toRows(s);
    for (const t of TABLES) expect(rows[t].length, t).toBeGreaterThan(0);
    expect(JSON.stringify(rows.users)).not.toContain("admin\\\":true"); // rights are not on the user rows
    expect(rows.users.every((r) => !("admin" in r))).toBe(true);
    const shuffled = Object.fromEntries(TABLES.map((t) => [t, [...rows[t]].reverse()])) as typeof rows;
    expect(fromRows(shuffled, ["admin"], s.seq)).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it("writes back only the rows that changed", async () => {
    const st = store(busy);
    await st.loadBank();
    expect(st.tables.transactions.size).toBeGreaterThan(100);
    st.writes.length = 0;
    await st.mutateBank((b) => ({ save: true, result: ops.doTransfer(b, "minji", "sp-minji", "sv-minji", 1000, "") }));
    expect(st.writes).toHaveLength(1);
    expect(Object.keys(st.writes[0]!)).toEqual(["transactions"]);
    expect(st.writes[0]!.transactions).toMatchObject({ put: [{ from_id: "sp-minji", to_id: "sv-minji", amount: 1000 }], del: [] });

    st.writes.length = 0;
    await st.mutateBank((b) => ({ save: true, result: ops.saveRouter(b, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 10 }], "sp-minji") }));
    const w = st.writes[0]!;
    expect(Object.keys(w).sort()).toEqual(["audit_log", "router_rules", "router_versions"]);
    expect(w.router_rules!.put).toHaveLength(1);
    expect(w.router_rules!.del).toHaveLength(2); // three rules became one
    expect((await st.loadBank()).bank.routers.find((r) => r.id === "rt-minji")!.rules).toEqual([{ to: "home", mode: "pct", value: 10 }]);
  });
  it("writes nothing for a rejected operation and for an unchanged bank", async () => {
    const st = store();
    const { version } = await st.loadBank();
    st.writes.length = 0;
    await st.mutateBank((b) => {
      const error = ops.doTransfer(b, "minji", "sp-joon", "sp-minji", 1000, "");
      return { save: !error, result: error };
    });
    expect(st.writes).toHaveLength(0);
    expect((await st.loadBank()).version).toBe(version);
    expect(changedRows(null, toRows(seed())).transactions!.put.length).toBeGreaterThan(100);
  });
});

describe("10. server-side guarantees", () => {
  it("20 simultaneous ₩1,000 transfers from ₩10,000 give exactly 10 successes and ₩0", async () => {
    const st = store(() => {
      const s = seed();
      ops.openAccount(s, "jiho", "pot", "spending", "Pot");
      ops.doTransfer(s, "jiho", "sp-jiho", "pot", 10000, "");
      return s;
    });
    const start = (await st.loadBank()).bank;
    expect(bal(start, "pot")).toBe(10000);
    const target = bal(start, "sp-jiho");

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        st.mutateBank((b) => {
          const error = ops.doTransfer(b, "jiho", "pot", "sp-jiho", 1000, "");
          return { save: !error, result: error };
        }),
      ),
    );
    expect(results.filter((r) => r === "")).toHaveLength(10);
    expect(results.filter((r) => r.includes("Insufficient balance"))).toHaveLength(10);
    const end = (await st.loadBank()).bank;
    expect(bal(end, "pot")).toBe(0);
    expect(bal(end, "sp-jiho")).toBe(target + 10000);
    expect(end.tx.filter((t) => t.from === "pot")).toHaveLength(10);
    expect(new Set(end.tx.map((t) => t.id)).size).toBe(end.tx.length);
  }, 30000);

  it("rejects requests to the server function that name another user's account as the source", async () => {
    const st = store();
    const before = (await st.loadBank()).bank;
    const jiho: { uid: string | null; expired: boolean } = { uid: "jiho", expired: false };
    const send = (name: string, args: unknown[], who = jiho) => runOp(who, parseOp({ name, args }), st.mutateBank);
    st.writes.length = 0;

    const attempts: [string, unknown[]][] = [
      ["transfer", ["sp-minji", "sp-jiho", 50000, "mine now"]], // another user's spending
      ["transfer", ["sv-minji", "sp-jiho", 50000, ""]], // another user's savings
      ["transfer", ["sp-minji", before.accounts.find((a) => a.id === "sp-jiho")!.no, 50000, ""]],
      ["transfer", ["club-mat", "sp-jiho", 50000, ""]], // a group account he only contributes to
      ["transfer", ["home", "sp-jiho", 50000, ""]], // a group he is not in
      ["pay", ["sp-minji", "Shop", "", 50000, ""]],
      ["pay", ["home", "Shop", "", 50000, "food"]],
      ["pay", ["club-mat", "Shop", "", 50000, "food"]], // member, but not a payer
      ["withdraw", ["sp-minji", 50000]],
      ["withdraw", ["club-mat", 50000]],
    ];
    for (const [name, args] of attempts) {
      const r = await send(name, args);
      expect(r.error, `${name} ${JSON.stringify(args)}`).not.toBe("");
      expect(r.bank).toBeUndefined();
    }
    // The user comes from the session only: a request cannot name who it acts for.
    expect(() => parseOp({ name: "transfer", args: ["minji", "sp-minji", "sp-jiho", 50000, ""] })).toThrow();
    expect(() => parseOp({ name: "transfer", args: ["sp-minji", "sp-jiho", "50000", ""] })).toThrow();
    expect(() => parseOp({ name: "__proto__", args: [] })).toThrow();
    expect((await send("transfer", ["sp-jiho", "sp-minji", 1000, ""], { uid: null, expired: false })).error).toBe("Log in first.");
    expect((await send("transfer", ["sp-minji", "sp-jiho", 1000, ""], { uid: "ghost", expired: false })).error).toBe("Log in first.");

    expect(st.writes).toHaveLength(0);
    const after = (await st.loadBank()).bank;
    expect(after).toEqual(before);

    // The same request for his own account goes through, and he is sent only his own view.
    const ok = await send("transfer", ["sp-jiho", "sp-minji", 1000, ""]);
    expect(ok.error).toBe("");
    expect(ok.bank!.accounts.find((a) => a.id === "sp-minji")!.no).toBe("");
    expect(bal((await st.loadBank()).bank, "sp-jiho")).toBe(bal(before, "sp-jiho") - 1000);
  });
});
