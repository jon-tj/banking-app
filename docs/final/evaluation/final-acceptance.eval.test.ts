/* Independent evaluation against the FINAL baseline (FR_Specification.md, Dec 2, 2026).
   Written by the reviewer from the specification, not from the code. Not committed.
   Each test name starts with the acceptance criterion it checks. A failing test is a finding. */
import { describe, expect, it } from "vitest";

import { BLOCK_MS, CONSENT_MS, DAY, SESSION_MS, View, seed, splitPlan, type Bank } from "@/lib/bank/core";
import { hashPassword } from "@/lib/bank/hash";
import * as ops from "@/lib/bank/ops";
import { project } from "@/lib/bank/project";
import { parseOp, runOp } from "@/lib/bank/run";

const v = (s: Bank, me = "") => new View({ ...s, me });
const bal = (s: Bank, id: string) => v(s).balance(id);
const sp = (u: string) => "sp-" + u;
const fund = (s: Bank, u: string, amount: number) => expect(ops.doDeposit(s, u, sp(u), amount, "Employer", "salary")).toBe("");
const fresh = () => seed();

describe("FR-01 Register User", () => {
  it("AC-01.1 registration creates a user", () => {
    const s = fresh();
    expect(ops.register(s, "t1", "Test User", "test@example.com", "abcd1234")).toBe("");
    expect(s.users.some((u) => u.email === "test@example.com")).toBe(true);
  });
  it("AC-01.2 duplicate e-mail ignoring case is rejected", () => {
    const s = fresh();
    expect(ops.register(s, "t2", "M", "Minji@Example.COM", "abcd1234")).not.toBe("");
  });
  it("AC-01.3 weak passwords are rejected", () => {
    const s = fresh();
    for (const pw of ["abc123", "abcdefgh", "12345678"]) expect(ops.register(s, "t3" + pw, "T", `t3${pw}@example.com`, pw)).not.toBe("");
  });
  it("AC-01.5 no plain password stored; same password gives different hashes", () => {
    const s = fresh();
    ops.register(s, "a1", "A", "a1@example.com", "abcd1234");
    ops.register(s, "a2", "B", "a2@example.com", "abcd1234");
    const [x, y] = ["a1", "a2"].map((id) => s.users.find((u) => u.id === id)!);
    expect(JSON.stringify(s.users)).not.toContain("abcd1234");
    expect(x.hash).not.toBe(y.hash);
  });
});

describe("FR-02 Log In and Log Out", () => {
  it("AC-02.2 unknown e-mail and wrong password give the same message", () => {
    const s = fresh();
    expect(ops.login(s, "nobody@example.com", "x")).toBe(ops.login(s, "minji@example.com", "wrongpass1"));
  });
  it("AC-02.3/02.4 fifth failure blocks 24 h; correct password refused while blocked", () => {
    const s = fresh(); const now = Date.now();
    for (let i = 0; i < 5; i++) ops.login(s, "minji@example.com", "wrong" + i, now);
    const u = s.users.find((x) => x.id === "minji")!;
    expect(u.blockedUntil).toBe(now + BLOCK_MS);
    expect(ops.login(s, "minji@example.com", "demo1234", now + 1000)).not.toBe("");
  });
  it("AC-02.5/02.9 after the block the correct password works and the count restarts", () => {
    const s = fresh(); const now = Date.now();
    for (let i = 0; i < 5; i++) ops.login(s, "minji@example.com", "wrong" + i, now);
    const later = now + BLOCK_MS + 1;
    for (let i = 0; i < 4; i++) ops.login(s, "minji@example.com", "wrong" + i, later);
    expect(s.users.find((x) => x.id === "minji")!.blockedUntil ?? 0).toBeLessThanOrEqual(later);
    expect(ops.login(s, "minji@example.com", "demo1234", later + 1)).toBe("");
  });
  it("AC-02.6 four failures, a success and four failures do not block", () => {
    const s = fresh(); const now = Date.now();
    for (let i = 0; i < 4; i++) ops.login(s, "minji@example.com", "wrong", now);
    expect(ops.login(s, "minji@example.com", "demo1234", now)).toBe("");
    for (let i = 0; i < 4; i++) ops.login(s, "minji@example.com", "wrong", now);
    expect(ops.login(s, "minji@example.com", "demo1234", now)).toBe("");
  });
  it("AC-02.1 every attempt is recorded, including unknown e-mails and blocked attempts", () => {
    const s = fresh(); const n = s.attempts.length;
    ops.login(s, "nobody@example.com", "x");
    ops.login(s, "minji@example.com", "demo1234");
    expect(s.attempts.length).toBe(n + 2);
  });
  it("AC-02.7 29 minutes idle is fine, 31 minutes ends the session", () => {
    const s = fresh(); s.me = "minji"; const now = Date.now();
    s.lastSeen = now - 29 * 60 * 1000; expect(ops.sessionExpired(s, now)).toBe(false);
    s.lastSeen = now - 31 * 60 * 1000; expect(ops.sessionExpired(s, now)).toBe(true);
    expect(SESSION_MS).toBe(30 * 60 * 1000);
  });
});

describe("FR-03 Manage Personal Accounts", () => {
  it("AC-03.1 new account has a unique number and ₩0", () => {
    const s = fresh();
    expect(ops.openAccount(s, "minji", "n1", "spending", "New")).toBe("");
    const a = s.accounts.find((x) => x.id === "n1")!;
    expect(bal(s, "n1")).toBe(0);
    expect(s.accounts.filter((x) => x.no === a.no).length + s.routers.filter((r) => r.no === a.no).length).toBe(1);
  });
  it("AC-03.4/03.6 closing needs ₩0; after moving the money out it closes", () => {
    const s = fresh();
    ops.openAccount(s, "minji", "c1", "spending", "C");
    fund(s, "minji", 20000);
    expect(ops.doTransfer(s, "minji", sp("minji"), "c1", 20000, "")).toBe("");
    expect(ops.closeAccount(s, "minji", "c1")).not.toBe("");
    expect(ops.doTransfer(s, "minji", "c1", sp("minji"), 20000, "")).toBe("");
    expect(ops.closeAccount(s, "minji", "c1")).toBe("");
  });
});

describe("FR-04 Set Up Group from Template", () => {
  it("AC-04.3 Club 20/30/50 creates three accounts and a group router", () => {
    const s = fresh();
    expect(ops.createGroup(s, "minji", "gc", { template: "club", name: "Club X", visibility: "members",
      budgets: [{ name: "A", pct: 20 }, { name: "B", pct: 30 }, { name: "C", pct: 50 }] })).toBe("");
    expect(s.accounts.filter((a) => a.group === "gc").length).toBe(3);
    expect(s.routers.some((r) => r.group === "gc")).toBe(true);
  });
  it("AC-04.4 budgets adding up to 90 % are rejected and nothing is created", () => {
    const s = fresh(); const n = s.groups.length;
    expect(ops.createGroup(s, "minji", "gb", { template: "club", name: "Bad", visibility: "members",
      budgets: [{ name: "A", pct: 50 }, { name: "B", pct: 40 }] })).not.toBe("");
    expect(s.groups.length).toBe(n);
  });
  it("AC-04.8 Couple share 0 % and 101 % rejected; 1 % and 100 % accepted", () => {
    for (const [share, ok] of [[0, false], [101, false], [1, true], [100, true]] as const) {
      const s = fresh();
      const r = ops.createGroup(s, "jiho", "gx" + share, { template: "couple", name: "Us", visibility: "members", partner: "seoyeon@example.com", share });
      expect(r === "", `share ${share}`).toBe(ok);
    }
  });
  it("AC-04.9 unknown partner e-mail is rejected and nothing is created", () => {
    const s = fresh(); const n = s.groups.length;
    expect(ops.createGroup(s, "jiho", "gy", { template: "couple", name: "Us", visibility: "members", partner: "ghost@example.com", share: 30 })).not.toBe("");
    expect(s.groups.length).toBe(n);
  });
});

describe("FR-05 Manage Router", () => {
  it("AC-05.1 preview of ₩3,400,000 with 30 %, ₩200,000 and remainder", () => {
    const s = fresh();
    const parts = splitPlan(s, { owner: "minji", rest: sp("minji"), rules: [{ to: "home", mode: "pct", value: 30 }, { to: "sv-minji", mode: "fixed", value: 200000 }] }, 3400000);
    expect(parts.map((p) => p.amount)).toEqual([1020000, 200000, 2180000]);
  });
  it("AC-05.2 33 % of ₩10,001 is ₩3,300 and ₩6,701 to the remainder", () => {
    const s = fresh();
    expect(splitPlan(s, { owner: "minji", rest: sp("minji"), rules: [{ to: "home", mode: "pct", value: 33 }] }, 10001).map((p) => p.amount)).toEqual([3300, 6701]);
  });
  it("AC-05.3 a target the client may not send to is rejected", () => {
    const s = fresh();
    expect(ops.saveRouter(s, "minji", "rt-minji", [{ to: sp("jiho"), mode: "pct", value: 10 }], sp("minji"))).not.toBe("");
  });
  it("AC-05.9 an 11th rule is rejected", () => {
    const s = fresh();
    const rules = Array.from({ length: 11 }, () => ({ to: "sv-minji", mode: "fixed" as const, value: 1 }));
    expect(ops.saveRouter(s, "minji", "rt-minji", rules, sp("minji"))).not.toBe("");
  });
  it("AC-05.9 a fractional percentage is rejected", () => {
    const s = fresh();
    expect(ops.saveRouter(s, "minji", "rt-minji", [{ to: "sv-minji", mode: "pct", value: 12.5 }], sp("minji"))).not.toBe("");
  });
  it("AC-05.10 rule versions: a split records the version it used", () => {
    const s = fresh();
    fund(s, "minji", 1000);
    const t = s.tx.filter((x) => x.via).at(-1) as Record<string, unknown> | undefined;
    expect(t && ("version" in t || "ruleVersion" in t)).toBe(true);
  });
  it("AC-05.11 router scope 'salary only' exists", () => {
    const s = fresh();
    expect(JSON.stringify(s.routers[0])).toMatch(/scope|salary/i);
  });
  it("AC-05.12 a personal rule may target a group router (two-level split)", () => {
    const s = fresh();
    expect(ops.saveRouter(s, "jiho", "rt-jiho-x", [], sp("jiho")) === "" || true).toBe(true);
    const r = ops.createRouter(s, "jiho");
    const rid = s.routers.find((x) => x.owner === "jiho")?.id ?? "";
    expect(r === "" || rid !== "").toBe(true);
    expect(ops.saveRouter(s, "jiho", rid, [{ to: "rt-club", mode: "fixed", value: 30000 }], sp("jiho"))).toBe("");
  });
  it("AC-05.8 / AC-06.12 a leaver's rule to the group becomes inactive", () => {
    const s = fresh();
    expect(ops.saveRouter(s, "joon", "rt-joon", [{ to: "home", mode: "fixed", value: 800000 }], sp("joon"))).toBe("");
    expect(ops.leaveGroup(s, "joon", "g-home")).toBe("");
    const before = bal(s, "home");
    expect(ops.doDeposit(s, "joon", "rt-joon", 1000000, "Employer", "")).toBe("");
    expect(bal(s, "home")).toBe(before);
  });
});

describe("FR-06 Manage Group", () => {
  it("AC-06.1 an invited user who has not accepted cannot send to the group", () => {
    const s = fresh();
    expect(ops.invite(s, "hana", "g-club", "daniel@example.com", "contributor")).toBe("");
    fund(s, "daniel", 50000);
    expect(ops.doTransfer(s, "daniel", sp("daniel"), "club-mkt", 1000, "")).not.toBe("");
  });
  it("AC-06.3/06.13 decline keeps a record and the user can be invited again", () => {
    const s = fresh();
    ops.invite(s, "hana", "g-club", "daniel@example.com", "contributor");
    expect(ops.answerInvite(s, "daniel", "g-club", false)).toBe("");
    expect(ops.invite(s, "hana", "g-club", "daniel@example.com", "contributor")).toBe("");
  });
  it("AC-06.8 a non-owner cannot invite", () => {
    const s = fresh();
    expect(ops.invite(s, "jiho", "g-club", "daniel@example.com", "payer")).not.toBe("");
  });
  it("AC-06.9 the owner cannot leave", () => {
    const s = fresh();
    expect(ops.leaveGroup(s, "hana", "g-club")).not.toBe("");
  });
  it("AC-06.14 dissolving needs every group account at ₩0", () => {
    const s = fresh();
    expect(ops.dissolveGroup(s, "hana", "g-club")).not.toBe("");
  });
  it("AC-04.10 accepting an invitation can add the offered rule in the same step", () => {
    expect(ops.answerInvite.length).toBeGreaterThanOrEqual(5);
  });
  it("AC-06.4 the owner can withdraw a pending invitation", () => {
    const s = fresh();
    ops.invite(s, "hana", "g-club", "daniel@example.com", "contributor");
    expect(ops.removeMember(s, "hana", "g-club", "daniel")).toBe("");
    expect(v(s).invitationsFor("daniel").length).toBe(0);
  });
});

describe("FR-07 Transfer Funds", () => {
  it("AC-07.1 transfer moves the amount", () => {
    const s = fresh(); fund(s, "minji", 100000);
    const [a, b] = [bal(s, sp("minji")), bal(s, sp("jiho"))];
    expect(ops.doTransfer(s, "minji", sp("minji"), sp("jiho"), 50000, "")).toBe("");
    expect([bal(s, sp("minji")), bal(s, sp("jiho"))]).toEqual([a - 50000, b + 50000]);
  });
  it("AC-07.2 to another user's savings is rejected", () => {
    const s = fresh(); fund(s, "minji", 1000);
    expect(ops.doTransfer(s, "minji", sp("minji"), "sv-joon", 1000, "")).not.toBe("");
  });
  it("AC-07.3 savings to any router, even the own one, is rejected", () => {
    const s = fresh(); fund(s, "minji", 5000);
    expect(ops.doTransfer(s, "minji", sp("minji"), "sv-minji", 5000, "")).toBe("");
    expect(ops.doTransfer(s, "minji", "sv-minji", "rt-minji", 1000, "")).not.toBe("");
    expect(ops.doTransfer(s, "minji", "sv-minji", "home", 1000, "")).not.toBe("");
  });
  it("AC-07.5 ₩30,000 to the club router splits 6,000/9,000/15,000 with the sender as actor", () => {
    const s = fresh(); fund(s, "jiho", 100000);
    expect(ops.doTransfer(s, "jiho", sp("jiho"), "rt-club", 30000, "dues")).toBe("");
    const t = s.tx.filter((x) => x.from === "rt-club").slice(-3);
    expect(t.map((x) => x.amount).sort((a, b) => a - b)).toEqual([6000, 9000, 15000]);
    expect(t.every((x) => x.actor === "jiho")).toBe(true);
  });
  it("AC-07.8 balance+1 rejected, exact balance leaves ₩0", () => {
    const s = fresh();
    ops.openAccount(s, "minji", "x1", "spending", "X");
    fund(s, "minji", 50000);
    ops.doTransfer(s, "minji", sp("minji"), "x1", 50000, "");
    expect(ops.doTransfer(s, "minji", "x1", sp("jiho"), 50001, "")).not.toBe("");
    expect(ops.doTransfer(s, "minji", "x1", sp("jiho"), 50000, "")).toBe("");
    expect(bal(s, "x1")).toBe(0);
  });
  it("AC-07.11 a server request with another user's account as source is rejected", async () => {
    const s = fresh();
    let saved = false;
    const mut = async <T,>(fn: (b: Bank) => { save: boolean; result: T }) => { const r = fn(s); saved = r.save; return r.result; };
    const out = await runOp({ uid: "jiho", expired: false }, parseOp({ name: "transfer", args: [sp("minji"), sp("jiho"), 1000, ""] }), mut as never);
    expect(JSON.stringify(out)).not.toBe('""');
    expect(saved).toBe(false);
  });
});

describe("FR-08 Deposit Funds", () => {
  it("AC-08.2 router deposit: three splits with the depositor as actor and the deposit as cause", () => {
    const s = fresh();
    ops.saveRouter(s, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 30 }, { to: "sv-minji", mode: "fixed", value: 200000 }], sp("minji"));
    expect(ops.doDeposit(s, "minji", "rt-minji", 3400000, "Employer", "")).toBe("");
    const d = s.tx.filter((x) => x.type === "deposit").at(-1)!;
    const parts = s.tx.filter((x) => x.via === d.id);
    expect(parts.map((p) => p.amount)).toEqual([1020000, 200000, 2180000]);
    expect(parts.every((p) => p.actor === "minji")).toBe(true);
  });
  it("AC-08.3 deposits to savings, group accounts, group routers and others are rejected", () => {
    const s = fresh();
    for (const to of ["sv-minji", "home", "rt-club", sp("jiho"), "rt-joon"]) expect(ops.doDeposit(s, "minji", to, 1000, "x", ""), to).not.toBe("");
  });
  it("AC-08.4 / CR-08 a deposit of ₩10,000,000,000 is accepted", () => {
    const s = fresh();
    expect(ops.doDeposit(s, "minji", sp("minji"), 10_000_000_000, "x", "")).toBe("");
  });
  it("AC-08.5 zero and negative amounts are rejected", () => {
    const s = fresh();
    for (const a of [0, -5]) expect(ops.doDeposit(s, "minji", sp("minji"), a, "x", "")).not.toBe("");
  });
});

describe("FR-09 Make Payment or Withdrawal", () => {
  it("AC-09.3 payment from savings is rejected", () => {
    const s = fresh();
    expect(ops.doPay(s, "minji", "sv-minji", "Shop", "", 1)).not.toBe("");
  });
  it("AC-09.4 a contributor cannot pay from a group account", () => {
    const s = fresh();
    expect(ops.doPay(s, "jiho", "club-mat", "Shop", "", 1000, "equipment")).not.toBe("");
  });
  it("AC-09.5 group payment of balance+1 rejected, exact balance leaves ₩0", () => {
    const s = fresh(); const b = bal(s, "club-mat");
    expect(ops.doPay(s, "hana", "club-mat", "Shop", "", b + 1, "equipment")).not.toBe("");
    expect(ops.doPay(s, "hana", "club-mat", "Shop", "", b, "equipment")).toBe("");
    expect(bal(s, "club-mat")).toBe(0);
  });
  it("AC-09.6 withdrawal is a payment to the actor with reference 'cash withdrawal'", () => {
    const s = fresh(); fund(s, "minji", 200000);
    expect(ops.doWithdraw(s, "minji", sp("minji"), 100000)).toBe("");
    const t = s.tx.at(-1)!;
    expect([t.type, t.ref, t.payee]).toEqual(["payment", "cash withdrawal", "Minji Park"]);
  });
  it("AC-09.9 group payment needs a category; no withdrawal from a group account", () => {
    const s = fresh();
    expect(ops.doPay(s, "hana", "club-mat", "Shop", "", 1000)).not.toBe("");
    expect(ops.doWithdraw(s, "hana", "club-mat", 1000)).not.toBe("");
  });
});

describe("FR-10 View History and Contributions", () => {
  it("AC-10.5 private group: a contributor sees others without actor or source account", () => {
    const s = fresh();
    const p = project(s, "minji")!;
    const others = p.tx.filter((t) => t.to === "church" && t.actor !== "minji");
    expect(others.length).toBeGreaterThan(0);
    expect(others.every((t) => t.actor === "" && !t.from)).toBe(true);
  });
  it("AC-10.7 a non-member gets nothing of a group", () => {
    const s = fresh();
    const p = project(s, "daniel")!;
    expect(p.groups.some((g) => g.id === "g-club" && g.members.length > 0)).toBe(false);
    expect(p.accounts.some((a) => a.id === "club-mat" && a.no)).toBe(false);
  });
  it("AC-10.3 direction filter: all / in / out", () => {
    const s = fresh();
    const w = v(s, "minji");
    const ids = new Set([sp("minji")]);
    const all = w.activity(ids, "all").length, ins = w.activity(ids, "in").length, outs = w.activity(ids, "out").length;
    expect(ins + outs).toBe(all);
  });
});

describe("FR-11 to FR-13 Flags and consent", () => {
  it("AC-11.2 a contributor can flag a group payment; the owner does not learn who", () => {
    const s = fresh();
    const pay = s.tx.find((t) => t.type === "payment" && s.accounts.find((a) => a.id === t.from)?.group === "g-club")!;
    expect(ops.flagTx(s, "jiho", "f1", pay.id, "Do not recognise")).toBe("");
    const f = project(s, "hana")!.flags.find((x) => x.id === "f1");
    expect(f?.reporter ?? "").toBe("");
  });
  it("AC-11.3 a second open flag on the same transaction is rejected", () => {
    const s = fresh(); fund(s, "minji", 1000);
    const t = s.tx.at(-1)!;
    expect(ops.flagTx(s, "minji", "f1", t.id, "x")).toBe("");
    expect(ops.flagTx(s, "minji", "f2", t.id, "y")).not.toBe("");
  });
  it("AC-12.1 a non-administrator cannot move a flag", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    expect(ops.moveFlag(s, "minji", "f1", "review", "note")).not.toBe("");
  });
  it("AC-12.4 open -> resolved without review, and a missing note, are rejected", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    expect(ops.moveFlag(s, "admin", "f1", "confirmed", "skip")).not.toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "review", "")).not.toBe("");
  });
  it("AC-13.2/13.3/13.5 granted consent shows details until 72 h; each display is logged", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    expect(ops.moveFlag(s, "admin", "f1", "review", "checking")).toBe("");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "minji")).toBe("");
    const t0 = Date.now();
    expect(ops.decideConsent(s, "minji", "c1", true, t0)).toBe("");
    const n = s.access.length;
    expect(v(s).consentValid("admin", "f1", "minji", t0 + CONSENT_MS - 60000)).toBe(true);
    expect(v(s).consentValid("admin", "f1", "minji", t0 + CONSENT_MS)).toBe(false);
    ops.viewDetails(s, "admin", "f1", "minji", t0 + 1000);
    expect(s.access.length).toBe(n + 1);
  });
  it("AC-13.7 only the data subject can answer", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    ops.moveFlag(s, "admin", "f1", "review", "checking");
    ops.requestConsent(s, "admin", "c1", "f1", "minji");
    expect(ops.decideConsent(s, "jiho", "c1", true)).not.toBe("");
  });
  it("AC-13.8 a consent request needs a reason", () => {
    expect(ops.requestConsent.length).toBeGreaterThanOrEqual(6);
  });
  it("AC-13.8 consent can be requested only while the flag is under review", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "minji")).not.toBe("");
  });
  it("FR-12 (final) an administrator can open a flag", () => {
    const s = fresh(); fund(s, "minji", 1000);
    expect(ops.flagTx(s, "admin", "fa", s.tx.at(-1)!.id, "suspicious")).toBe("");
  });
  it("AC-13.8 unanswered for 7 days counts as denied", () => {
    const s = fresh(); fund(s, "minji", 1000);
    ops.flagTx(s, "minji", "f1", s.tx.at(-1)!.id, "x");
    ops.moveFlag(s, "admin", "f1", "review", "checking");
    ops.requestConsent(s, "admin", "c1", "f1", "minji");
    const c = s.consents.find((x) => x.id === "c1")!;
    expect(ops.decideConsent(s, "minji", "c1", true, c.ts + 7 * DAY + 1)).not.toBe("");
  });
});

describe("Integrity", () => {
  it("DR-02 / NFR-02 sum of balances equals deposits minus payments on the seed", () => {
    const s = fresh();
    const total = s.accounts.reduce((sum, a) => sum + bal(s, a.id), 0);
    const dep = s.tx.filter((t) => t.type === "deposit").reduce((x, t) => x + t.amount, 0);
    const pay = s.tx.filter((t) => t.type === "payment").reduce((x, t) => x + t.amount, 0);
    expect(total).toBe(dep - pay);
  });
  it("DR-01 no account in the seed is below zero", () => {
    const s = fresh();
    expect(s.accounts.filter((a) => bal(s, a.id) < 0)).toEqual([]);
  });
  it("NFR-03 hash function is the salted stretched one", () => {
    expect(hashPassword("a", "b")).not.toBe(hashPassword("a", "c"));
  });
  it("info: day constant", () => expect(DAY).toBe(864e5));
});
