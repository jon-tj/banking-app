import { describe, expect, it } from "vitest";

import { View, deposit, seed, splitPlan, type Bank } from "@/lib/bank/core";

const as = (s: Bank, me: string) => new View({ ...s, me });

describe("router split", () => {
  it("uses the same remainder for grouped 20% and 30%, then 10% of the 50000 left", () => {
    const s = seed();
    const rt = { owner: "minji", rest: "sp-minji", rules: [
      { to: "sv-minji", mode: "pct" as const, value: 20, group: "first" },
      { to: "home", mode: "pct" as const, value: 30, group: "first" },
      { to: "church", mode: "pct" as const, value: 10 },
    ] };
    expect(splitPlan(s, rt, 100000).map((p) => p.amount)).toEqual([20000, 30000, 5000, 45000]);
    expect(splitPlan(s, rt, 100000).map((p) => p.why)).toEqual(["20% of ₩100,000", "30% of ₩100,000", "10% of ₩50,000", "Remainder"]);
  });

  it("caps an overallocated group without overdrawing the router", () => {
    const s = seed();
    const rt = { owner: "minji", rest: "sp-minji", rules: [
      { to: "sv-minji", mode: "pct" as const, value: 80, group: "first" },
      { to: "home", mode: "pct" as const, value: 80, group: "first" },
      { to: "church", mode: "pct" as const, value: 10 },
    ] };
    expect(splitPlan(s, rt, 100000).map((p) => p.amount)).toEqual([80000, 20000]);
  });

  it("keeps the group base after fixed and inactive rules, rounding percentages down", () => {
    const s = seed();
    const rt = { owner: "minji", rest: "sp-minji", rules: [
      { to: "sv-minji", mode: "fixed" as const, value: 50000 },
      { to: "home", mode: "fixed" as const, value: 10000, group: "second" },
      { to: "missing", mode: "pct" as const, value: 50, group: "second" },
      { to: "church", mode: "pct" as const, value: 33, group: "second" },
    ] };
    expect(splitPlan(s, rt, 100001).map((p) => p.amount)).toEqual([50000, 10000, 16500, 23501]);
  });

  it("takes a percentage of what is left after the rules above it", () => {
    const s = seed();
    const rt = { owner: "minji", rest: "sp-minji", rules: [{ to: "sv-minji", mode: "fixed" as const, value: 50000 }, { to: "home", mode: "pct" as const, value: 10 }] };
    expect(splitPlan(s, rt, 300000).map((p) => p.amount)).toEqual([50000, 25000, 225000]);
    expect(splitPlan(s, { ...rt, rules: [...rt.rules].reverse() }, 300000).map((p) => p.amount)).toEqual([30000, 50000, 220000]);
  });

  it("takes rules in order and sends the rest on", () => {
    const s = seed();
    const rt = s.routers.find((r) => r.id === "rt-minji")!;
    expect(splitPlan(s, rt, 3000000).map((p) => [p.to, p.amount])).toEqual([
      ["home", 900000],
      ["sv-minji", 200000],
      ["church", 50000],
      ["sp-minji", 1850000],
    ]);
  });

  it("caps each rule by what is left, so the total never exceeds the amount", () => {
    const s = seed();
    const rt = s.routers.find((r) => r.id === "rt-joon")!;
    const plan = splitPlan(s, rt, 900000);
    expect(plan.map((p) => p.amount)).toEqual([800000, 100000]);
    expect(plan.reduce((sum, p) => sum + p.amount, 0)).toBe(900000);
  });

  it("skips rules for a group the router's owner has left", () => {
    const s = seed();
    const church = s.groups.find((g) => g.id === "g-church")!;
    church.members = church.members.filter((m) => m.user !== "minji");
    const rt = s.routers.find((r) => r.id === "rt-minji")!;
    expect(splitPlan(s, rt, 3000000).some((p) => p.to === "church")).toBe(false);
  });

  it("credits a split deposit to the accounts and leaves nothing in the router", () => {
    const s = seed();
    const before = new View(s);
    deposit(s, "rt-minji", 1000000, "Test", "", "minji");
    const after = new View(s);
    expect(after.balance("rt-minji")).toBe(0);
    expect(after.balance("home") - before.balance("home")).toBe(300000);
  });
});

describe("what can go where", () => {
  const s = seed();
  const minji = as(s, "minji");

  it("lets a member send from spending to a group, but not from savings", () => {
    expect(minji.transferBlock("minji", minji.acct("sp-minji"), minji.acct("home"))).toBe("");
    expect(minji.transferBlock("minji", minji.acct("sv-minji"), minji.acct("home"))).not.toBe("");
  });

  it("stops people who are not members from sending to a group", () => {
    expect(minji.transferBlock("jiho", minji.acct("sp-jiho"), minji.acct("home"))).toBe(
      "Only members can send money to a group account.",
    );
  });

  it("lets anyone send to a spending account, but savings only move between your own accounts", () => {
    expect(minji.transferBlock("minji", minji.acct("sp-minji"), minji.acct("sp-joon"))).toBe("");
    expect(minji.transferBlock("minji", minji.acct("sv-minji"), minji.acct("sp-joon"))).not.toBe("");
    expect(minji.transferBlock("minji", minji.acct("sp-minji"), minji.acct("sv-joon"))).not.toBe("");
  });

  it("lets only the owner and payers pay from a group, never below zero", () => {
    expect(minji.payBlock("joon", minji.acct("home"))).toBe("");
    expect(minji.payBlock("jiho", minji.acct("club-mat"))).not.toBe("");
    expect(minji.payBlock("minji", minji.acct("home"), minji.balance("home") + 1)).toContain("Insufficient balance");
  });

  it("never pays from savings", () => {
    expect(minji.payBlock("minji", minji.acct("sv-minji"))).not.toBe("");
  });

  it("accepts deposits only to your own spending account or router", () => {
    expect(minji.depositBlock("minji", minji.acct("sp-minji"))).toBe("");
    expect(minji.depositBlock("minji", minji.routerById("rt-minji"))).toBe("");
    expect(minji.depositBlock("minji", minji.acct("sv-minji"))).not.toBe("");
    expect(minji.depositBlock("minji", minji.acct("home"))).not.toBe("");
  });

  it("hides other members' giving in a private group from contributors only", () => {
    const church = s.groups.find((g) => g.id === "g-church")!;
    expect(minji.seesAll("minji", church)).toBe(false);
    expect(minji.seesAll("choi", church)).toBe(true);
  });
});
