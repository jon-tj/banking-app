/* Re-check of the eight gaps with behaviour tests (reviewer's own, not committed). */
import { describe, expect, it } from "vitest";

import { View, seed, type Bank } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { project } from "@/lib/bank/project";

const v = (s: Bank, me = "") => new View({ ...s, me });
const bal = (s: Bank, id: string) => v(s).balance(id);
const sp = (u: string) => "sp-" + u;

describe("gap re-check", () => {
  it("AC-05.9 11 rules rejected, 10 accepted", () => {
    const s = seed();
    const r = (n: number) => Array.from({ length: n }, () => ({ to: "sv-minji", mode: "fixed" as const, value: 1 }));
    expect(ops.saveRouter(s, "minji", "rt-minji", r(11), sp("minji"))).not.toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", r(10), sp("minji"))).toBe("");
  });
  it("AC-05.10 a split keeps the version it used across a rule change", () => {
    const s = seed();
    expect(ops.saveRouter(s, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 30 }], sp("minji"))).toBe("");
    expect(ops.doDeposit(s, "minji", "rt-minji", 100000, "E", "", true)).toBe("");
    const d1 = s.tx.filter((t) => t.type === "deposit").at(-1)!;
    const v1 = s.tx.find((t) => t.via === d1.id)!.rv;
    expect(ops.saveRouter(s, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 50 }], sp("minji"))).toBe("");
    expect(ops.doDeposit(s, "minji", "rt-minji", 100000, "E", "", true)).toBe("");
    const d2 = s.tx.filter((t) => t.type === "deposit").at(-1)!;
    const v2 = s.tx.find((t) => t.via === d2.id)!.rv;
    expect(typeof v1).toBe("number");
    expect(v2).toBe((v1 as number) + 1);
    expect(s.tx.find((t) => t.via === d1.id)!.rv).toBe(v1);
  });
  it("AC-05.11 salary-only router sends a non-salary deposit wholly to the remainder", () => {
    const s = seed();
    expect(ops.saveRouter(s, "minji", "rt-minji", [{ to: "home", mode: "pct", value: 30 }], sp("minji"), "salary")).toBe("");
    const home = bal(s, "home"), mine = bal(s, sp("minji"));
    expect(ops.doDeposit(s, "minji", "rt-minji", 50000, "Friend", "", false)).toBe("");
    expect([bal(s, "home") - home, bal(s, sp("minji")) - mine]).toEqual([0, 50000]);
    expect(ops.doDeposit(s, "minji", "rt-minji", 100000, "Employer", "", true)).toBe("");
    expect(bal(s, "home") - home).toBe(30000);
  });
  it("AC-05.12 personal rule to the club router splits again; member credited; inactive after leaving", () => {
    const s = seed();
    if (!s.routers.some((r) => r.owner === "jiho")) expect(ops.createRouter(s, "jiho")).toBe("");
    const rid = s.routers.find((r) => r.owner === "jiho")!.id;
    expect(ops.saveRouter(s, "jiho", rid, [{ to: "rt-club", mode: "fixed", value: 30000 }], sp("jiho"))).toBe("");
    const before = ["club-mkt", "club-mat", "club-trips"].map((a) => bal(s, a));
    expect(ops.doDeposit(s, "jiho", rid, 2000000, "Employer", "", true)).toBe("");
    const gained = ["club-mkt", "club-mat", "club-trips"].map((a, i) => bal(s, a) - before[i]!);
    expect(gained).toEqual([6000, 9000, 15000]);
    const second = s.tx.filter((t) => t.from === "rt-club").slice(-3);
    expect(second.every((t) => t.actor === "jiho" && !!t.via)).toBe(true);
    const first = s.tx.find((t) => t.id === second[0]!.via)!;
    expect(first.from).toBe(rid);
    expect(ops.leaveGroup(s, "jiho", "g-club")).toBe("");
    const after = ["club-mkt", "club-mat", "club-trips"].map((a) => bal(s, a));
    expect(ops.doDeposit(s, "jiho", rid, 2000000, "Employer", "", true)).toBe("");
    expect(["club-mkt", "club-mat", "club-trips"].map((a) => bal(s, a))).toEqual(after);
  });
  it("AC-05.12 a group router cannot target another router (no third level)", () => {
    const s = seed();
    expect(ops.saveRouter(s, "hana", "rt-club", [{ to: "rt-minji", mode: "pct", value: 10 }], "club-trips")).not.toBe("");
  });
  it("AC-04.10 accepting a Couple invitation with the offered rule adds it in the same step", () => {
    const s = seed();
    expect(ops.createGroup(s, "jiho", "gz", { template: "couple", name: "Us", visibility: "members", partner: "seoyeon@example.com", share: 25 })).toBe("");
    expect(ops.answerInvite(s, "seoyeon", "gz", true, true)).toBe("");
    const acct = s.accounts.find((a) => a.group === "gz")!.id;
    const rt = s.routers.find((r) => r.owner === "seoyeon");
    expect(rt?.rules.some((r) => r.to === acct && r.mode === "pct" && r.value === 25)).toBe(true);
  });
  it("AC-13.8 reason required, only under review, only reporter or actor", () => {
    const s = seed();
    expect(ops.doDeposit(s, "minji", sp("minji"), 1000, "x", "")).toBe("");
    const tx = s.tx.at(-1)!;
    expect(ops.flagTx(s, "minji", "f1", tx.id, "x")).toBe("");
    expect(ops.requestConsent(s, "admin", "c0", "f1", "minji", "need")).not.toBe("");
    expect(ops.moveFlag(s, "admin", "f1", "review", "checking")).toBe("");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "minji", "")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c2", "f1", "jiho", "need")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c3", "f1", "minji", "Confirm the deposit")).toBe("");
    const seen = project(s, "minji")!.consents.find((c) => c.id === "c3");
    expect(seen?.reason).toBe("Confirm the deposit");
  });
  it("AC-12.6 (app numbering) an administrator can open a flag and is the reporter", () => {
    const s = seed();
    const tx = s.tx.at(-1)!;
    expect(ops.flagTx(s, "admin", "fa", tx.id, "suspicious")).toBe("");
    expect(s.flags.find((f) => f.id === "fa")?.reporter).toBe("admin");
    expect(ops.flagTx(s, "admin", "fb", s.tx.at(-2)!.id, "")).not.toBe("");
  });
  it("AC-10.3 in + out = all for every user's personal accounts and groups", () => {
    const s = seed();
    for (const u of ["minji", "joon", "hana", "jiho", "choi"]) {
      const w = v(s, u);
      const ids = new Set(s.accounts.filter((a) => a.owner === u).map((a) => a.id));
      const all = w.activity(ids, "all").length;
      expect(w.activity(ids, "in").length + w.activity(ids, "out").length, u).toBe(all);
    }
  });
  it("regression: totals still reconcile after all gap features", () => {
    const s = seed();
    ops.createRouter(s, "jiho");
    const rid = s.routers.find((r) => r.owner === "jiho")!.id;
    ops.saveRouter(s, "jiho", rid, [{ to: "rt-club", mode: "pct", value: 10 }], sp("jiho"), "salary");
    ops.doDeposit(s, "jiho", rid, 3333333, "Employer", "", true);
    ops.doDeposit(s, "jiho", rid, 1000, "Friend", "", false);
    const total = s.accounts.reduce((x, a) => x + bal(s, a.id), 0);
    const dep = s.tx.filter((t) => t.type === "deposit").reduce((x, t) => x + t.amount, 0);
    const pay = s.tx.filter((t) => t.type === "payment").reduce((x, t) => x + t.amount, 0);
    expect(total).toBe(dep - pay);
    for (const r of s.routers) expect(bal(s, r.id)).toBe(0);
  });
});
