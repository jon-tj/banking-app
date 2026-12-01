import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { BLOCK_MS, CONSENT_MS, DEMO_PASSWORD, SESSION_MS, View, maskEmail, maskName, seed, type Bank } from "@/lib/bank/core";
import { hashPassword, sha256 } from "@/lib/bank/hash";
import * as ops from "@/lib/bank/ops";
import { project } from "@/lib/bank/project";

const view = (s: Bank, me: string) => new View({ ...s, me });
const bal = (s: Bank, id: string) => view(s, "").balance(id);
const snapshot = (s: Bank) => JSON.stringify({ ...s, attempts: [] });

describe("FR-01 register", () => {
  it("hashes like SHA-256 and stores only salted hashes (AC-01.5)", () => {
    expect(sha256("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
    const long = "x".repeat(200);
    expect(sha256(long)).toBe(createHash("sha256").update(long).digest("hex"));
    const s = seed();
    expect(ops.register(s, "u1", "A One", "a1@example.com", "abcd1234")).toBe("");
    expect(ops.register(s, "u2", "A Two", "a2@example.com", "abcd1234")).toBe("");
    const [a, b] = [s.users.find((u) => u.id === "u1")!, s.users.find((u) => u.id === "u2")!];
    expect(JSON.stringify(s.users)).not.toContain("abcd1234");
    expect(a.hash).not.toBe(b.hash);
    expect(a.hash).toBe(hashPassword("abcd1234", a.salt!));
  });
  it("creates a user and logs them in (AC-01.1), rejects duplicates and weak input (AC-01.2 to 01.4)", () => {
    const s = seed();
    expect(ops.register(s, "u1", "Test User", "test@example.com", "abcd1234")).toBe("");
    expect(s.me).toBe("u1");
    const before = s.users.length;
    expect(ops.register(s, "u2", "M", "Minji@Example.COM", "abcd1234")).not.toBe("");
    for (const pw of ["abc123", "abcdefgh", "12345678"]) expect(ops.register(s, "u3", "T", "t3@example.com", pw)).not.toBe("");
    expect(ops.register(s, "u4", "", "t4@example.com", "abcd1234")).not.toBe("");
    expect(ops.register(s, "u5", "T", "test@", "abcd1234")).not.toBe("");
    expect(s.users.length).toBe(before);
  });
});

describe("FR-02 log in", () => {
  const t0 = 1_800_000_000_000;
  it("gives the same message for a wrong password and an unknown e-mail, and records attempts (AC-02.1, 02.2)", () => {
    const s = seed();
    const wrong = ops.login(s, "minji@example.com", "nope", t0);
    expect(wrong).toBe(ops.login(s, "nobody@example.com", "nope", t0));
    expect(ops.login(s, "minji@example.com", DEMO_PASSWORD, t0)).toBe("");
    expect(s.me).toBe("minji");
    expect(s.attempts.map((a) => a.ok)).toEqual([false, false, true]);
  });
  it("blocks for 24 hours after five failures, by stored time only (AC-02.3 to 02.5)", () => {
    const s = seed();
    for (let i = 0; i < 4; i++) expect(ops.login(s, "joon@example.com", "x", t0 + i)).toBe(ops.LOGIN_FAILED);
    expect(ops.login(s, "joon@example.com", "x", t0 + 4)).toContain("blocked");
    expect(s.users.find((u) => u.id === "joon")!.blockedUntil).toBe(t0 + 4 + BLOCK_MS);
    expect(ops.login(s, "joon@example.com", DEMO_PASSWORD, t0 + BLOCK_MS)).toContain("blocked");
    expect(s.me).toBeNull();
    expect(ops.login(s, "joon@example.com", DEMO_PASSWORD, t0 + 4 + BLOCK_MS)).toBe("");
  });
  it("resets the count on success (AC-02.6)", () => {
    const s = seed();
    for (let i = 0; i < 4; i++) ops.login(s, "hana@example.com", "x", t0);
    expect(ops.login(s, "hana@example.com", DEMO_PASSWORD, t0)).toBe("");
    for (let i = 0; i < 4; i++) expect(ops.login(s, "hana@example.com", "x", t0)).toBe(ops.LOGIN_FAILED);
    expect(s.users.find((u) => u.id === "hana")!.blockedUntil).toBeUndefined();
  });
  it("ends a session after more than 30 minutes without a request (AC-02.7)", () => {
    const s = seed();
    ops.login(s, "minji@example.com", DEMO_PASSWORD, t0);
    expect(ops.sessionExpired(s, t0 + 29 * 60_000)).toBe(false);
    expect(ops.sessionExpired(s, t0 + SESSION_MS + 1)).toBe(true);
  });
});

describe("FR-03 personal accounts", () => {
  it("opens with a unique number and ₩0, renames, and closes only when allowed (AC-03.1 to 03.6)", () => {
    const s = seed();
    expect(ops.openAccount(s, "jiho", "n1", "spending", "Trips")).toBe("");
    const a = s.accounts.find((x) => x.id === "n1")!;
    expect([...s.accounts, ...s.routers].filter((x) => x.no === a.no)).toHaveLength(1);
    expect(bal(s, "n1")).toBe(0);
    expect(ops.renameAccount(s, "jiho", "n1", "Travel")).toBe("");
    expect(a.name).toBe("Travel");
    expect(ops.renameAccount(s, "hana", "n1", "Mine")).not.toBe("");

    expect(ops.doTransfer(s, "jiho", "sp-jiho", "n1", 20000, "")).toBe("");
    expect(ops.closeAccount(s, "jiho", "n1")).toContain("₩0");
    expect(ops.doTransfer(s, "jiho", "n1", "sp-jiho", 20000, "")).toBe("");
    expect(ops.closeAccount(s, "jiho", "n1")).toBe("");
    expect(s.tx.some((t) => t.to === "n1")).toBe(true); // history kept
    expect(ops.doTransfer(s, "jiho", "sp-jiho", "n1", 1000, "")).not.toBe("");
    expect(ops.doTransfer(s, "jiho", "n1", "sp-jiho", 1000, "")).not.toBe("");
    // a router rule points to Minji's savings
    expect(ops.closeAccount(s, "minji", "sv-minji")).not.toBe("");
  });
  it("cannot close an account with an open flag (AC-03.4, AC-11.6)", () => {
    const s = seed();
    ops.openAccount(s, "jiho", "n1", "spending", "Trips");
    ops.doTransfer(s, "jiho", "sp-jiho", "n1", 5000, "");
    ops.doTransfer(s, "jiho", "n1", "sp-jiho", 5000, "");
    const t = s.tx.find((x) => x.to === "n1")!;
    expect(ops.flagTx(s, "jiho", "f1", t.id, "Not me")).toBe("");
    expect(ops.closeAccount(s, "jiho", "n1")).toContain("flag");
  });
});

describe("FR-04 group from a template", () => {
  it("Couple creates the account, the invitation and the top router rule (AC-04.1)", () => {
    const s = seed();
    expect(ops.createGroup(s, "minji", "g1", { template: "couple", name: "Nest", visibility: "members", partner: "Joon@example.com", share: 30 })).toBe("");
    const g = s.groups.find((x) => x.id === "g1")!;
    expect(s.accounts.filter((a) => a.group === "g1")).toHaveLength(1);
    expect(g.members).toMatchObject([{ user: "joon", role: "payer", state: "invited" }]);
    expect(g.visibility).toBe("members");
    expect(s.routers.find((r) => r.owner === "minji")!.rules[0]).toEqual({ to: "g1-0", mode: "pct", value: 30 });
  });
  it("Couple creates a router when there is none, or no rule without a spending account (AC-04.2)", () => {
    const s = seed();
    ops.createGroup(s, "hana", "g1", { template: "couple", name: "", visibility: "members", partner: "jiho@example.com", share: 10 });
    expect(s.routers.find((r) => r.owner === "hana")).toMatchObject({ rest: "sp-hana" });
    ops.register(s, "nu", "New User", "nu@example.com", "abcd1234");
    expect(ops.createGroup(s, "nu", "g2", { template: "couple", name: "", visibility: "members", partner: "jiho@example.com", share: 10 })).toBe("");
    expect(s.routers.some((r) => r.owner === "nu")).toBe(false);
  });
  it("Club creates budgets and a group router; bad budgets create nothing (AC-04.3, 04.4, 04.6)", () => {
    const s = seed();
    const budgets = [{ name: "Marketing", pct: 20 }, { name: "Materials", pct: 30 }, { name: "Joint exercises", pct: 50 }];
    expect(ops.createGroup(s, "jiho", "g1", { template: "club", name: "Club", visibility: "private", budgets })).toBe("");
    expect(s.groups.find((g) => g.id === "g1")!.visibility).toBe("private");
    expect(s.routers.find((r) => r.group === "g1")).toMatchObject({
      rest: "g1-2", rules: [{ to: "g1-0", mode: "pct", value: 20 }, { to: "g1-1", mode: "pct", value: 30 }],
    });
    // Each budget gets its share of the whole payment.
    expect(view(s, "jiho").split(s.routers.find((r) => r.group === "g1")!, 30000).map((x) => x.amount)).toEqual([6000, 9000, 15000]);
    for (const bad of [[{ name: "A", pct: 90 }], [{ name: "A", pct: 110 }], [{ name: "", pct: 100 }]]) {
      const c = structuredClone(s);
      expect(ops.createGroup(c, "jiho", "g9", { template: "club", name: "X", visibility: "members", budgets: bad })).not.toBe("");
    }
  });
  it("Church is private by default; Custom uses the chosen visibility (AC-04.5)", () => {
    const s = seed();
    ops.createGroup(s, "jiho", "g1", { template: "church", name: "", visibility: "private" });
    ops.createGroup(s, "jiho", "g2", { template: "custom", name: "", visibility: "members" });
    expect(s.accounts.filter((a) => a.group === "g1" || a.group === "g2")).toHaveLength(2);
    expect(s.groups.find((g) => g.id === "g2")!.visibility).toBe("members");
  });
});

describe("FR-05 router", () => {
  it("adds the rule a couple's account offers to the partner who accepted, creating a router if needed (UC-04)", () => {
    const s = seed();
    ops.createGroup(s, "hana", "g1", { template: "couple", name: "Nest", visibility: "members", partner: "jiho@example.com", share: 10 });
    expect(ops.addRule(s, "jiho", "g1-0", "fixed", 50000)).toBe("Not found."); // invited, not yet a member
    ops.answerInvite(s, "jiho", "g1", true);
    expect(ops.addRule(s, "jiho", "g1-0", "pct", 0)).not.toBe("");
    expect(ops.addRule(s, "jiho", "g1-0", "fixed", 50000)).toBe("");
    expect(s.routers.find((r) => r.owner === "jiho")).toMatchObject({ rest: "sp-jiho", rules: [{ to: "g1-0", mode: "fixed", value: 50000 }] });
    expect(ops.addRule(s, "jiho", "g1-0", "pct", 10)).toContain("already");
    expect(ops.addRule(s, "grace", "g1-0", "pct", 10)).toBe("Not found."); // not a member
  });
  it("saves rules through the operation schema and applies them to the next deposit", async () => {
    const { OPS } = await import("@/lib/bank/registry");
    const s = seed();
    const args = OPS.saveRouter.schema.parse(["rt-minji", [
      { to: "sv-minji", mode: "pct", value: 20 },
      { to: "home", mode: "pct", value: 30 },
      { to: "church", mode: "pct", value: 10 },
    ], "sp-minji"]);
    expect(OPS.saveRouter.run(s, "minji", args, "")).toBe("");
    const n = s.tx.length;
    expect(ops.doDeposit(s, "minji", "rt-minji", 100000, "Example", "")).toBe("");
    expect(s.tx.slice(n + 1).map((t) => t.amount)).toEqual([20000, 30000, 10000, 40000]);
    expect(bal(s, "rt-minji")).toBe(0);
  });
  it("previews the split (AC-05.1, 05.2)", () => {
    const s = seed();
    const v = view(s, "minji");
    const rt = { owner: "minji", rest: "sp-minji", rules: [{ to: "home", mode: "pct" as const, value: 30 }, { to: "sv-minji", mode: "fixed" as const, value: 200000 }] };
    expect(v.split(rt, 3400000).map((p) => p.amount)).toEqual([1020000, 200000, 2180000]);
    expect(v.split({ ...rt, rules: [{ to: "home", mode: "pct", value: 33 }] }, 10001).map((p) => p.amount)).toEqual([3300, 6701]);
  });
  it("rejects targets the client may not send to, empty targets and zero values; only owners edit (AC-05.3, 05.4, 05.6)", () => {
    const s = seed();
    const rule = (to: string, value = 10) => ({ to, mode: "pct" as const, value });
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("sp-joon")], "sp-minji")).not.toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("club-mat")], "sp-minji")).toBe(""); // member of the club
    expect(ops.saveRouter(s, "jiho", "rt-minji", [], "sp-jiho")).not.toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("")], "sp-minji")).not.toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("home", 0)], "sp-minji")).not.toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", [], "home")).not.toBe("");
    expect(ops.saveRouter(s, "jiho", "rt-club", [], "club-mat")).not.toBe(""); // member, not owner
    expect(ops.saveRouter(s, "hana", "rt-club", [rule("home")], "club-mat")).not.toBe("");
    expect(ops.saveRouter(s, "hana", "rt-club", [rule("club-mkt", 60), rule("club-mat", 60)], "club-trips")).toBe(""); // >100% is saved (AC-05.5)
  });
});

describe("FR-06 group", () => {
  it("keeps invited users out until they accept (AC-06.1, 06.3, 06.4)", () => {
    const s = seed();
    expect(ops.doTransfer(s, "joon", "sp-joon", "rt-club", 1000, "")).not.toBe(""); // invitation pending
    expect(view(s, "joon").members(s.groups.find((g) => g.id === "g-club")!).some((m) => m.user === "joon")).toBe(false);
    expect(ops.answerInvite(s, "joon", "g-club", false)).toBe("");
    expect(s.groups.find((g) => g.id === "g-club")!.members.find((m) => m.user === "joon")!.state).toBe("declined");
    expect(ops.invite(s, "hana", "g-club", "joon@example.com", "contributor")).toBe("");
    expect(ops.removeMember(s, "hana", "g-club", "joon")).toBe("");
    expect(view(s, "joon").invitationsFor("joon")).toHaveLength(0);
  });
  it("applies role changes straight away (AC-06.6)", () => {
    const s = seed();
    expect(ops.doPay(s, "jiho", "club-mat", "Shop", "", 1000, "equipment")).not.toBe("");
    expect(ops.setRole(s, "hana", "g-club", "jiho", "payer")).toBe("");
    expect(ops.doPay(s, "jiho", "club-mat", "Shop", "", 1000, "equipment")).toBe("");
    ops.setRole(s, "hana", "g-club", "jiho", "contributor");
    expect(ops.doPay(s, "jiho", "club-mat", "Shop", "", 1000, "equipment")).not.toBe("");
  });
  it("lets only the owner manage, and never lets the owner leave or be removed (AC-06.8, 06.9)", () => {
    const s = seed();
    const before = snapshot(s);
    expect(ops.invite(s, "jiho", "g-club", "choi@example.com", "payer")).not.toBe("");
    expect(ops.setRole(s, "jiho", "g-club", "minji", "payer")).not.toBe("");
    expect(ops.setVisibility(s, "jiho", "g-club", "private")).not.toBe("");
    expect(ops.addGroupAccount(s, "jiho", "g-club", "x", "Snacks")).not.toBe("");
    expect(ops.closeAccount(s, "jiho", "club-mat")).not.toBe("");
    expect(ops.leaveGroup(s, "hana", "g-club")).not.toBe("");
    expect(ops.removeMember(s, "hana", "g-club", "hana")).not.toBe("");
    expect(snapshot(s)).toBe(before);
  });
  it("closes a group account only when empty, unused by the group number and not the last (AC-06.7)", () => {
    const s = seed();
    expect(ops.closeAccount(s, "hana", "club-mat")).not.toBe(""); // has money
    ops.addGroupAccount(s, "hana", "g-club", "snacks", "Snacks");
    expect(ops.closeAccount(s, "hana", "snacks")).toBe("");
    expect(ops.closeAccount(s, "minji", "home")).not.toBe(""); // only account
  });
  it("logs changes with actor and time (AC-06.10) and makes a leaver's router rule inactive (AC-06.12)", () => {
    const s = seed();
    expect(ops.leaveGroup(s, "joon", "g-home")).toBe("");
    expect(s.log.at(-1)).toMatchObject({ actor: "joon", group: "g-home" });
    const before = bal(s, "home");
    expect(ops.doDeposit(s, "joon", "rt-joon", 3900000, "Seoul Metro", "Salary")).toBe("");
    expect(bal(s, "home")).toBe(before);
  });
});

describe("FR-07 transfer", () => {
  it("moves money by account number, with the sender as actor (AC-07.1)", () => {
    const s = seed();
    const [m, j] = [bal(s, "sp-minji"), bal(s, "sp-jiho")];
    const no = s.accounts.find((a) => a.id === "sp-jiho")!.no;
    expect(ops.doTransfer(s, "minji", "sp-minji", no, 50000, "hi")).toBe("");
    expect([bal(s, "sp-minji"), bal(s, "sp-jiho")]).toEqual([m - 50000, j + 50000]);
    expect(s.tx.at(-1)).toMatchObject({ actor: "minji", from: "sp-minji", to: "sp-jiho", amount: 50000 });
  });
  it("splits a transfer to a club number in the same step (AC-07.5)", () => {
    const s = seed();
    const n = s.tx.length;
    expect(ops.doTransfer(s, "jiho", "sp-jiho", "rt-club", 30000, "dues")).toBe("");
    const [cause, ...parts] = s.tx.slice(n);
    expect(parts.map((p) => p.amount)).toEqual([6000, 9000, 15000]); // the budgets share the whole payment
    expect(parts.every((p) => p.actor === "jiho" && p.via === cause!.id)).toBe(true);
    expect(bal(s, "rt-club")).toBe(0);
  });
  it("rejects what the flow rules forbid and changes nothing (AC-07.2 to 07.4, 07.6, 07.7, 07.9, 07.11)", () => {
    const s = seed();
    const before = snapshot(s);
    const bad: [string, string, string, number][] = [
      ["minji", "sp-minji", "sv-joon", 1000], // another user's savings
      ["minji", "sv-minji", "sp-joon", 1000], // savings to another user
      ["minji", "sv-minji", "home", 1000], // savings to a group
      ["minji", "sv-minji", "rt-club", 1000],
      ["grace", "sp-grace", "home", 1000], // not a member
      ["joon", "sp-joon", "club-mat", 1000], // invitation pending
      ["minji", "home", "sp-minji", 1000], // group account as source
      ["minji", "sp-joon", "sp-minji", 1000], // another user's account as source
      ["minji", "sp-minji", "sp-joon", 0],
      ["minji", "sp-minji", "sp-joon", -5],
      ["minji", "sp-minji", "0000-00-0000000", 1000],
    ];
    for (const [uid, from, to, amt] of bad) expect(ops.doTransfer(s, uid, from, to, amt, ""), `${from} -> ${to}`).not.toBe("");
    expect(snapshot(s)).toBe(before);
    expect(ops.doTransfer(s, "minji", "sp-minji", "sv-minji", 1000, "")).toBe("");
    expect(ops.doTransfer(s, "minji", "sv-minji", "sp-minji", 1000, "")).toBe("");
  });
  it("never lets an account go below ₩0, also for many requests in a row (AC-07.8, 07.10)", () => {
    const s = seed();
    ops.openAccount(s, "jiho", "n1", "spending", "Pot");
    ops.doTransfer(s, "jiho", "sp-jiho", "n1", 10000, "");
    const results = Array.from({ length: 20 }, () => ops.doTransfer(s, "jiho", "n1", "sp-jiho", 1000, ""));
    expect(results.filter((r) => r === "")).toHaveLength(10);
    expect(results[10]).toContain("Insufficient balance");
    expect(bal(s, "n1")).toBe(0);
    expect(s.tx.filter((t) => t.from === "n1")).toHaveLength(10);
  });
});

describe("FR-08 deposit", () => {
  it("records the deposit and splits one to a router (AC-08.1, 08.2)", () => {
    const s = seed();
    ops.saveRouter(s, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 30 }, { to: "sv-minji", mode: "fixed", value: 200000 }], "sp-minji");
    const n = s.tx.length;
    expect(ops.doDeposit(s, "minji", "rt-minji", 3400000, "Hanbit Design", "Salary")).toBe("");
    const [dep, ...parts] = s.tx.slice(n);
    expect(dep).toMatchObject({ type: "deposit", payer: "Hanbit Design", actor: "minji" });
    expect(parts.map((p) => p.amount)).toEqual([1020000, 200000, 2180000]);
    expect(parts.every((p) => p.actor === "minji" && p.via === dep!.id)).toBe(true);
  });
  it("rejects other targets and amounts that are not positive whole won; there is no upper limit (AC-08.3 to 08.5)", () => {
    const s = seed();
    for (const to of ["sv-minji", "home", "sp-joon", "rt-joon"]) expect(ops.doDeposit(s, "minji", to, 1000, "X", "")).not.toBe("");
    const before = bal(s, "sp-minji");
    expect(ops.doDeposit(s, "minji", "sp-minji", 1, "X", "")).toBe("");
    expect(ops.doDeposit(s, "minji", "sp-minji", 10_000_001, "X", "")).toBe("");
    expect(ops.doDeposit(s, "minji", "sp-minji", 5_000_000_000, "X", "")).toBe("");
    expect(bal(s, "sp-minji")).toBe(before + 1 + 10_000_001 + 5_000_000_000);
    for (const bad of [0, -1, 1.5, Number.NaN]) expect(ops.doDeposit(s, "minji", "sp-minji", bad, "X", "")).not.toBe("");
  });
});

describe("FR-09 payment and withdrawal", () => {
  it("records a payment on the sender's side only (AC-09.1) and a withdrawal as a payment to the user (AC-09.6)", () => {
    const s = seed();
    const total = s.accounts.reduce((sum, a) => sum + bal(s, a.id), 0);
    expect(ops.doPay(s, "minji", "sp-minji", "SK Telecom", "Phone bill", 65000)).toBe("");
    expect(s.tx.at(-1)).toMatchObject({ type: "payment", payee: "SK Telecom", ref: "Phone bill", actor: "minji" });
    expect(s.accounts.reduce((sum, a) => sum + bal(s, a.id), 0)).toBe(total - 65000);
    expect(ops.doWithdraw(s, "minji", "sp-minji", 100000)).toBe("");
    expect(s.tx.at(-1)).toMatchObject({ type: "payment", payee: "Minji Park", ref: "cash withdrawal", amount: 100000 });
  });
  it("rejects more than the balance, savings, contributors and missing payees (AC-09.2 to 09.5, 09.7)", () => {
    const s = seed();
    expect(ops.doPay(s, "minji", "sp-minji", "X", "", bal(s, "sp-minji") + 1)).toContain("Insufficient balance");
    expect(ops.doWithdraw(s, "minji", "sp-minji", bal(s, "sp-minji") + 1)).toContain("Insufficient balance");
    expect(ops.doPay(s, "minji", "sv-minji", "X", "", 1000)).not.toBe("");
    expect(ops.doPay(s, "jiho", "club-mat", "X", "", 1000, "food")).not.toBe("");
    expect(ops.doPay(s, "hana", "club-mat", "", "", 1000, "food")).not.toBe("");
    expect(ops.doPay(s, "hana", "club-mat", "X", "", 0, "food")).not.toBe("");
    const all = bal(s, "club-mat");
    expect(ops.doPay(s, "hana", "club-mat", "X", "", all + 1, "food")).not.toBe("");
    expect(ops.doPay(s, "hana", "club-mat", "X", "", all, "food")).toBe("");
    expect(bal(s, "club-mat")).toBe(0);
  });
});

describe("FR-10 what each user is sent", () => {
  const s = seed();
  it("sends nothing about a group to non-members and invited users, except the invitation (AC-10.7)", () => {
    const grace = JSON.stringify(project(s, "grace"));
    expect(grace).not.toContain("Seoul Trail Club");
    expect(grace).not.toContain("Our home");
    const joon = project(s, "joon")!;
    expect(joon.groups.find((g) => g.id === "g-club")).toMatchObject({ name: "Seoul Trail Club", members: [{ user: "joon", state: "invited" }] });
    expect(joon.accounts.some((a) => a.group === "g-club")).toBe(false);
    expect(joon.tx.some((t) => t.to === "club-mat" || t.from === "club-mat")).toBe(false);
  });
  it("never sends password hashes or other users' account numbers", () => {
    const out = JSON.stringify(project(s, "minji"));
    expect(out).not.toContain(s.users[0]!.hash!);
    expect(out).not.toContain(s.accounts.find((a) => a.id === "sp-grace")!.no);
    expect(project(s, "minji")!.accounts.map((a) => a.id)).toEqual(expect.arrayContaining(["sp-minji", "sv-minji", "home", "church"]));
  });
  it("hides who contributed in a private group from contributors, not from the owner (AC-10.5)", () => {
    const minji = project(s, "minji")!;
    const gifts = minji.tx.filter((t) => t.to === "church" && t.type === "transfer");
    expect(gifts.length).toBeGreaterThan(3);
    expect(gifts.every((t) => t.actor === "minji" || (t.actor === "" && !t.from))).toBe(true);
    const choi = project(s, "choi")!;
    expect(choi.tx.filter((t) => t.to === "church").some((t) => t.actor === "grace")).toBe(true);
  });
  it("shows the amount that caused a router transfer (UC-10 step 2, AC-10.2)", () => {
    const v = view(s, "minji");
    const salary = s.tx.find((t) => t.type === "deposit" && t.to === "rt-minji" && t.amount === 3400000)!;
    const split = s.tx.find((t) => t.via === salary.id && t.to === "home")!;
    expect(v.causeAmount(split)).toBe(3400000);
    expect(v.causeAmount(salary)).toBe(0);
  });

  it("checks the amount before the target (INC-01 step 1)", () => {
    expect(ops.doDeposit(seed(), "minji", "sv-minji", 0, "Employer", "")).toMatch(/whole won/);
  });

  it("sets up a couple without a router rule when there is no spending account (UC-04 E3)", () => {
    const b = seed();
    ops.register(b, "newbie", "New Bie", "newbie@example.com", "passw0rd1");
    expect(ops.createGroup(b, "newbie", "g-new", { template: "couple", name: "Home", visibility: "members", partner: "joon@example.com", share: 30 })).toBe("");
    expect(b.groups.some((g) => g.id === "g-new")).toBe(true);
    expect(b.routers.some((r) => r.owner === "newbie")).toBe(false);
  });

  it("credits dues to the member who paid and ranks contributions (AC-10.2, 10.6)", () => {
    const v = view(s, "hana");
    const rows = v.groupFlows(s.groups.find((g) => g.id === "g-club")!, "all").rows;
    expect(rows.find((r) => r.user === "jiho")!.amount).toBe(90000 + 50000);
    expect(rows.find((r) => r.user === "hana")!.amount).toBe(90000);
  });
});

describe("FR-11 to FR-13 flags, administrator, consent", () => {
  const setup = () => {
    const s = seed();
    // A payer pays from the club's account; Hana, the owner, flags it.
    ops.setRole(s, "hana", "g-club", "jiho", "payer");
    ops.doPay(s, "jiho", "club-mat", "Gear Co", "", 5000, "equipment");
    const tx = s.tx.at(-1)!.id;
    return { s, tx };
  };
  it("lets the account owner or an active group member flag, once, without touching balances (AC-11.1 to 11.5)", () => {
    const { s, tx } = setup();
    const before = bal(s, "club-mat");
    expect(ops.flagTx(s, "joon", "f0", tx, "no")).not.toBe(""); // invited, not an active member
    expect(ops.flagTx(s, "grace", "f0", tx, "no")).not.toBe("");
    expect(ops.flagTx(s, "hana", "f0", tx, " ")).not.toBe("");
    expect(ops.flagTx(s, "hana", "f1", tx, "Unknown shop")).toBe("");
    expect(s.flags[0]).toMatchObject({ state: "open", reporter: "hana", reason: "Unknown shop" });
    expect(ops.flagTx(s, "hana", "f2", tx, "Again")).not.toBe("");
    expect(bal(s, "club-mat")).toBe(before);
  });
  it("moves flags only Open → Under review → Resolved, with a note, by an administrator (AC-12.1, 12.4, 12.5)", () => {
    const { s, tx } = setup();
    ops.flagTx(s, "hana", "f1", tx, "Unknown shop");
    expect(ops.moveFlag(s, "hana", "f1", "review", "note")).not.toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "confirmed", "note")).not.toBe(""); // skips a step
    expect(ops.moveFlag(s, "admin", "f1", "review", "")).not.toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "review", "Looking into it")).toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "review", "again")).not.toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "rejected", "The payer confirmed it")).toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "confirmed", "changed my mind")).not.toBe("");
    expect(project(s, "hana")!.flags[0]!.history.map((h) => [h.state, h.by])).toEqual([["open", "hana"], ["review", "admin"], ["resolved", "admin"]]);
  });
  it("masks clients for the administrator and searches by time and user (AC-12.2, 12.3)", () => {
    const { s } = setup();
    expect(maskName("Minji Park")).toBe("M**** P***");
    expect(maskEmail("minji@example.com")).toBe("m****@example.com");
    const admin = project(s, "admin")!;
    const out = JSON.stringify(admin);
    expect(out).not.toContain("Minji Park");
    expect(out).not.toContain("minji@example.com");
    const v = new View(admin);
    const mid = s.tx[Math.floor(s.tx.length / 2)]!.ts;
    expect(v.adminSearch({ from: mid }).every((t) => t.ts >= mid)).toBe(true);
    expect(v.adminSearch({ from: mid }).length).toBe(s.tx.filter((t) => t.ts >= mid).length);
    const jiho = v.adminSearch({ user: "jiho" });
    expect(jiho.length).toBeGreaterThan(0);
    expect(jiho.every((t) => t.actor === "jiho" || t.from === "sp-jiho" || t.to === "sp-jiho")).toBe(true);
  });
  it("shows details only under an unexpired consent from the right client, and logs it (AC-13.1 to 13.5, 13.7)", () => {
    const { s, tx } = setup();
    const t0 = 1_800_000_000_000;
    ops.flagTx(s, "hana", "f1", tx, "Unknown shop");
    ops.moveFlag(s, "admin", "f1", "review", "Looking into it");
    expect(ops.requestConsent(s, "admin", "c0", "nope", "jiho", "To verify the payer")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c0", "f1", "minji", "To verify the payer")).not.toBe(""); // not involved
    expect(ops.requestConsent(s, "hana", "c0", "f1", "jiho", "To verify the payer")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "jiho", "To verify the payer")).toBe("");
    s.consents[0]!.ts = t0; // asked at t0, answered the same moment
    expect(project(s, "jiho")!.consents).toHaveLength(1);
    expect(project(s, "hana")!.consents).toHaveLength(0);
    expect(ops.viewDetails(s, "admin", "f1", "jiho", t0)).not.toBe("");
    expect(ops.decideConsent(s, "hana", "c1", true, t0)).not.toBe(""); // only the client asked
    expect(ops.decideConsent(s, "jiho", "c1", true, t0)).toBe("");
    expect(s.consents[0]!.expiresAt).toBe(t0 + CONSENT_MS);
    expect(ops.viewDetails(s, "admin", "f1", "jiho", t0 + CONSENT_MS - 60_000)).toBe("");
    expect(s.access).toMatchObject([{ admin: "admin", subject: "jiho", flag: "f1" }]);
    expect(ops.viewDetails(s, "admin", "f1", "hana", t0)).not.toBe(""); // Jiho's consent never unmasks Hana
    expect(ops.viewDetails(s, "admin", "f1", "jiho", t0 + CONSENT_MS)).not.toBe("");
    expect(ops.viewDetails(s, "hana", "f1", "jiho", t0)).not.toBe("");
    // revoke
    ops.requestConsent(s, "admin", "c2", "f1", "hana", "To verify the reporter");
    s.consents[1]!.ts = t0;
    ops.decideConsent(s, "hana", "c2", true, t0);
    expect(ops.viewDetails(s, "admin", "f1", "hana", t0 + 1)).toBe("");
    expect(ops.revokeConsent(s, "hana", "c2")).toBe("");
    expect(ops.viewDetails(s, "admin", "f1", "hana", t0 + 2)).not.toBe("");
  });
});

describe("example data", () => {
  it("reconciles: all balances together equal deposits minus payments, and routers hold ₩0 (DR-02, DR-05)", () => {
    const s = seed();
    ops.doDeposit(s, "minji", "rt-minji", 1234567, "Test", "");
    ops.doTransfer(s, "jiho", "sp-jiho", "rt-club", 30001, "");
    ops.doWithdraw(s, "hana", "sp-hana", 999);
    const sum = (type: string) => s.tx.filter((t) => t.type === type).reduce((n, t) => n + t.amount, 0);
    expect(s.accounts.reduce((n, a) => n + bal(s, a.id), 0)).toBe(sum("deposit") - sum("payment"));
    expect(s.routers.map((r) => bal(s, r.id))).toEqual(s.routers.map(() => 0));
  });
  it("prepares a user's view of 10,000 transactions well within the 3-second limit (NFR-01)", () => {
    const s = seed();
    while (s.tx.length < 10000) {
      ops.doDeposit(s, "minji", "rt-minji", 100000, "Test", "");
      ops.doTransfer(s, "minji", "sp-minji", "rt-club", 30000, "");
    }
    const t = performance.now();
    expect(project(s, "minji")!.tx.length).toBeGreaterThan(5000);
    expect(performance.now() - t).toBeLessThan(1500);
  });
  it("starts with no account below ₩0", () => {
    const s = seed();
    expect(s.accounts.filter((a) => bal(s, a.id) < 0)).toEqual([]);
  });
});
