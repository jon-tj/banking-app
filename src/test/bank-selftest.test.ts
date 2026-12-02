/* The self-test's own rules: it leaves the other data as it was, and its
   verdicts fail when the numbers are wrong. */

import { describe, expect, it } from "vitest";

import { seed, transfer } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { CHECKS, FUND, GA, RUNS, SA, SB, clean, facts, fixture, judge, ledgerCheck, stepRequest } from "@/lib/bank/selftest";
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
});
