/* The self-test's own rules: it leaves the other data as it was, and its
   verdicts fail when the numbers are wrong. */

import { describe, expect, it } from "vitest";

import { View, consentState, seed, splitPlan, transfer } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { CHECKS, FUND, GA, RUNS, SA, SB, clean, facts, fixture, judge, ledgerCheck, resetKeeping, stepRequest } from "@/lib/bank/selftest";
import { toRows } from "@/lib/bank/storage";

const run = (s: ReturnType<typeof seed>, check: (typeof CHECKS)[number]) =>
  Array.from({ length: RUNS }, (_, i) => {
    const { uid, name, args } = stepRequest(check, i);
    const a = args as [string, string, never, never, string];
    return name === "pay" ? ops.doPay(s, uid, a[0], a[1], a[2], a[3], a[4]) : ops.doTransfer(s, uid, a[0], a[1], a[2], a[3]);
  });

describe("self-test", () => {
  it.each(CHECKS)("%s: passes on a correct bank and leaves every other row as it was", (check) => {
    const s = seed();
    const before = JSON.stringify(toRows(s));
    fixture(s, check);
    const errors = run(s, check);
    const lines = judge(check, errors, facts(s));
    expect(lines.filter((l) => !l.ok)).toEqual([]);
    expect(clean(s)).toBe(true);
    expect(JSON.stringify(toRows(s))).toBe(before);
    expect(clean(s)).toBe(false);
  });

  it("Reset demo data restores the example data and keeps a running self-test's rows", () => {
    const s = seed();
    const fresh = seed();
    const pristine = JSON.stringify(toRows(fresh));
    ops.doPay(s, "minji", "sp-minji", "Somebody", "", 5000);
    fixture(s, "payment");
    const errors = run(s, "payment");
    const before = facts(s);
    resetKeeping(s, fresh);
    expect(facts(s)).toEqual(before);
    expect(new Set(s.tx.map((t) => t.id)).size).toBe(s.tx.length);
    expect(judge("payment", errors, facts(s)).filter((l) => !l.ok)).toEqual([]);
    expect(clean(s)).toBe(true);
    expect(JSON.stringify(toRows(s))).toBe(pristine);
  });

  it("AC-07.10: fails when 11 transfers succeed or the balance is not ₩0", () => {
    const errors = [...Array<string>(11).fill(""), ...Array<string>(9).fill("Insufficient balance. X has ₩0.")];
    expect(judge("transfer", errors, { balances: { [SA]: -1000, [SB]: 11000, [GA]: 0 }, transfers: 11, payments: 0 }).every((l) => !l.ok)).toBe(true);
  });

  it("AC-09.8: fails when a payment was rejected for another reason", () => {
    const errors = [...Array<string>(10).fill(""), ...Array<string>(9).fill("Insufficient balance. X has ₩0."), "Choose an account."];
    const lines = judge("payment", errors, { balances: { [SA]: 0, [SB]: 0, [GA]: 0 }, transfers: 0, payments: 10 });
    expect(lines.filter((l) => !l.ok)).toHaveLength(1);
  });

  it("crossing transfers: fails when the total changed", () => {
    const lines = judge("crossing", Array<string>(RUNS).fill(""), { balances: { [SA]: FUND, [SB]: FUND - 1000, [GA]: 0 }, transfers: RUNS, payments: 0 });
    expect(lines.map((l) => l.ok)).toEqual([true, false, true]);
  });

  it("NFR-02: passes on the example data and catches an overdraft, lost money and a wrong split", () => {
    const s = seed();
    expect(ledgerCheck(s).filter((l) => !l.ok)).toEqual([]);

    const over = seed();
    transfer(over, "sv-minji", "home", 999_999_999, "minji", "");
    expect(ledgerCheck(over).map((l) => l.ok)).toEqual([false, true, true]);

    const lost = seed();
    transfer(lost, "home", "nowhere", 1, "minji", "");
    expect(ledgerCheck(lost)[1]?.ok).toBe(false);

    const wrong = seed();
    const part = wrong.tx.find((t) => t.via);
    if (!part) throw new Error("the example data has no split");
    part.amount += 1;
    expect(ledgerCheck(wrong)[2]?.ok).toBe(false);
  });

  it("the example data covers the demonstration", () => {
    const s = seed();
    const v = new View({ ...s, me: "admin" });
    const group = (id: string) => s.groups.find((g) => g.id === id)!;
    expect(group("g-home")).toMatchObject({ name: "Our home", template: "couple", visibility: "members", owner: "minji" });
    expect(group("g-home").members.map((m) => m.user)).toEqual(["joon"]);

    const club = group("g-club");
    expect(club.owner).toBe("hana");
    expect(club.members.find((m) => m.user === "jiho")?.role).toBe("contributor");
    expect(club.members.filter((m) => m.role === "payer").map((m) => m.user)).toEqual(["seoyeon"]);
    const clubRouter = s.routers.find((r) => r.group === "g-club")!;
    const name = (id: string) => s.accounts.find((a) => a.id === id)?.name;
    expect(splitPlan(s, clubRouter, 100000).map((p) => [name(p.to), p.amount])).toEqual([["Marketing", 20000], ["Materials", 30000], ["Joint exercises", 50000]]);

    expect(group("g-church")).toMatchObject({ visibility: "private", owner: "choi" });

    const jiho = s.routers.find((r) => r.owner === "jiho")!;
    expect(jiho).toMatchObject({ scope: "salary", rules: [{ to: clubRouter.id, mode: "fixed", value: 30000 }] });
    // every salary reached the club's three budgets through both routers
    const salaries = s.tx.filter((t) => t.to === jiho.id);
    expect(salaries.length).toBe(3);
    for (const t of salaries) {
      const share = s.tx.find((x) => x.via === t.id && x.to === clubRouter.id)!;
      expect(share.amount).toBe(30000);
      expect(s.tx.filter((x) => x.via === share.id).map((x) => x.amount)).toEqual([6000, 9000, 15000]);
    }

    expect(s.flags).toHaveLength(1);
    const flag = s.flags[0]!;
    const flagged = s.tx.find((t) => t.id === flag.tx)!;
    expect(flag).toMatchObject({ reporter: "jiho", state: "review" });
    expect(flagged).toMatchObject({ type: "payment", actor: "seoyeon" });
    expect(s.accounts.find((a) => a.id === flagged.from)?.group).toBe("g-club");
    expect(s.consents).toHaveLength(1);
    expect(s.consents[0]).toMatchObject({ flag: flag.id, subject: "seoyeon", admin: "admin" });
    expect(consentState(s.consents[0]!)).toBe("pending");

    expect(s.users.filter((u) => u.admin).map((u) => u.id)).toEqual(["admin"]);
    // history for the contribution charts: every group has contributions from several members in several months
    for (const g of s.groups) {
      const ids = new Set(s.accounts.filter((a) => a.group === g.id).map((a) => a.id));
      const gifts = s.tx.filter((t) => t.type === "transfer" && t.to && ids.has(t.to));
      expect(new Set(gifts.map((t) => t.actor)).size).toBeGreaterThanOrEqual(2);
      expect(new Set(gifts.map((t) => new Date(t.ts).getMonth())).size).toBeGreaterThanOrEqual(3);
    }
    expect(v.isAdmin("admin")).toBe(true);
    expect(ledgerCheck(s).filter((l) => !l.ok)).toEqual([]);
  });
});
