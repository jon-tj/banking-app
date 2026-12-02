/* The gaps closed on 2 Dec 2026: rule limit, rule versions, router scope,
   two-level splits, the offered rule in a Couple invitation, the reason for
   a consent request, flags opened by an administrator, and the history's
   money in / money out. */

import { describe, expect, it } from "vitest";

import { RULE_MAX, View, currentVersion, ruleActive, seedBase as seed, type Bank, type Rule } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { project } from "@/lib/bank/project";
import { parseOp, runOp } from "@/lib/bank/run";
import { fromRows, toRows, type Mutate } from "@/lib/bank/storage";

const view = (s: Bank, me: string) => new View({ ...s, me });
const bal = (s: Bank, id: string) => view(s, "").balance(id);
const router = (s: Bank, id: string) => s.routers.find((r) => r.id === id)!;
const rule = (to: string, value = 10, mode: Rule["mode"] = "pct"): Rule => ({ to, mode, value });
/** Sends a request the way a browser could: validated, then run as the session's user. */
const send = (s: Bank, uid: string, name: string, args: unknown[]) => {
  const mutate: Mutate = async (fn) => fn(s).result;
  return runOp({ uid, expired: false }, parseOp({ name, args }), mutate);
};
const splitsOf = (s: Bank, cause: string) => s.tx.filter((t) => t.via === cause);

describe("AC-05.9 a router holds at most 10 rules", () => {
  const rules = (n: number) => Array.from({ length: n }, () => rule("sv-minji", 1000, "fixed"));
  it("saves 10 rules and rejects 11, changing nothing", async () => {
    const s = seed();
    expect(RULE_MAX).toBe(10);
    expect(ops.saveRouter(s, "minji", "rt-minji", rules(10), "sp-minji")).toBe("");
    const before = JSON.stringify(s.routers);
    expect(ops.saveRouter(s, "minji", "rt-minji", rules(11), "sp-minji")).toBe(ops.TOO_MANY_RULES);
    expect((await send(s, "minji", "saveRouter", ["rt-minji", rules(11), "sp-minji"])).error).toBe(ops.TOO_MANY_RULES);
    expect(ops.saveRouter(s, "hana", "rt-club", Array.from({ length: 11 }, () => rule("club-mkt", 1)), "club-trips")).toBe(ops.TOO_MANY_RULES);
    expect(JSON.stringify(s.routers)).toBe(before);
  });
  it("does not let an offered rule become the 11th", () => {
    const s = seed();
    ops.saveRouter(s, "minji", "rt-minji", rules(10), "sp-minji");
    expect(ops.addRule(s, "minji", "church", "pct", 5)).not.toBe("");
    expect(router(s, "rt-minji").rules).toHaveLength(10);
  });
});

describe("AC-05.10 every save is a new, timestamped rule version", () => {
  it("adds a version on each save and never changes a past one", () => {
    const s = seed();
    const rt = router(s, "rt-minji");
    expect(rt.versions).toHaveLength(1);
    const first = JSON.stringify(rt.versions![0]);
    const t0 = Date.now();
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("home", 50)], "sp-minji")).toBe("");
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("home", 50)], "sp-minji")).toBe(""); // the same rules again: still a new version
    expect(rt.versions!.map((x) => x.n)).toEqual([1, 2, 3]);
    expect(JSON.stringify(rt.versions![0])).toBe(first);
    expect(rt.versions![1]).toMatchObject({ n: 2, rest: "sp-minji", scope: "all", rules: [rule("home", 50)] });
    expect(rt.versions![1]!.ts).toBeGreaterThanOrEqual(t0);
    expect(currentVersion(rt)!.n).toBe(3);
    // A rejected save adds none.
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("sp-joon")], "sp-minji")).not.toBe("");
    expect(rt.versions).toHaveLength(3);
  });
  it("records on every split transaction the version it applied", () => {
    const s = seed();
    ops.doDeposit(s, "minji", "rt-minji", 100000, "A", "", true);
    const one = s.tx.at(-1)!.via!;
    ops.saveRouter(s, "minji", "rt-minji", [rule("home", 50)], "sp-minji");
    ops.doDeposit(s, "minji", "rt-minji", 100000, "B", "", true);
    const two = s.tx.at(-1)!.via!;
    expect(splitsOf(s, one).length).toBeGreaterThan(0);
    expect(splitsOf(s, one).every((t) => t.rv === 1)).toBe(true);
    expect(splitsOf(s, two).map((t) => [t.to, t.amount, t.rv])).toEqual([["home", 50000, 2], ["sp-minji", 50000, 2]]);
    // Dues through a group's number record the group router's version.
    ops.doTransfer(s, "jiho", "sp-jiho", "rt-club", 10000, "");
    expect(splitsOf(s, s.tx.at(-1)!.via!).every((t) => t.rv === 1)).toBe(true);
    // Transfers that no router made carry no version.
    expect(s.tx.filter((t) => !t.via).every((t) => t.rv === undefined)).toBe(true);
  });
  it("gives new routers a first version, keeps versions in storage and sends them to the owner", () => {
    const s = seed();
    ops.register(s, "u1", "New User", "new@example.com", "abcd1234");
    ops.openAccount(s, "u1", "a1", "spending", "Main");
    ops.createRouter(s, "u1");
    expect(router(s, "rt-u1").versions).toHaveLength(1);
    ops.saveRouter(s, "minji", "rt-minji", [rule("home", 50)], "sp-minji", "salary");
    const back = fromRows(toRows(s), ["admin"], s.seq);
    expect(back.routers.find((r) => r.id === "rt-minji")!.versions).toEqual(router(s, "rt-minji").versions);
    expect(project(s, "minji")!.routers.find((r) => r.id === "rt-minji")!.versions).toHaveLength(2);
    expect(project(s, "joon")!.routers.find((r) => r.id === "rt-minji")?.versions).toBeUndefined();
  });
});

describe("AC-05.11 router scope: every incoming amount, or salary only", () => {
  it("splits every amount by default", () => {
    const s = seed();
    expect(router(s, "rt-minji").scope ?? "all").toBe("all");
    ops.doDeposit(s, "minji", "rt-minji", 1000000, "Gift", ""); // not marked as salary
    expect(splitsOf(s, s.tx.at(-1)!.via!).map((t) => t.to)).toEqual(["home", "sv-minji", "church", "sp-minji"]);
  });
  it("with salary only, sends anything that is not a salary deposit entirely to the remainder account", () => {
    const s = seed();
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("home", 30)], "sp-minji", "salary")).toBe("");
    expect(router(s, "rt-minji").scope).toBe("salary");
    const home = bal(s, "home");

    ops.doDeposit(s, "minji", "rt-minji", 100000, "Gift", "", false);
    const gift = s.tx.find((t) => t.payer === "Gift")!;
    expect(gift.salary).toBeUndefined();
    expect(splitsOf(s, gift.id).map((t) => [t.to, t.amount])).toEqual([["sp-minji", 100000]]);

    ops.doTransfer(s, "minji", "sp-minji", "rt-minji", 40000, ""); // a transfer is never a salary
    expect(splitsOf(s, s.tx.at(-1)!.via!).map((t) => [t.to, t.amount])).toEqual([["sp-minji", 40000]]);
    expect(bal(s, "home")).toBe(home);

    ops.doDeposit(s, "minji", "rt-minji", 100000, "Employer", "Salary", true);
    const pay = s.tx.find((t) => t.payer === "Employer")!;
    expect(pay.salary).toBe(true);
    expect(splitsOf(s, pay.id).map((t) => [t.to, t.amount])).toEqual([["home", 30000], ["sp-minji", 70000]]);
    expect(bal(s, "rt-minji")).toBe(0);
  });
  it("takes the checkbox from the request, keeps the scope when a save does not name one, and refuses it for a group router", async () => {
    const s = seed();
    await send(s, "minji", "saveRouter", ["rt-minji", [rule("home", 30)], "sp-minji", "salary"]);
    await send(s, "minji", "saveRouter", ["rt-minji", [rule("home", 20)], "sp-minji"]);
    expect(router(s, "rt-minji").scope).toBe("salary");
    expect((await send(s, "minji", "deposit", ["rt-minji", 50000, "X", ""])).error).toBe("");
    expect(splitsOf(s, s.tx.at(-1)!.via!).map((t) => t.to)).toEqual(["sp-minji"]);
    expect((await send(s, "minji", "deposit", ["rt-minji", 50000, "X", "", true])).error).toBe("");
    expect(splitsOf(s, s.tx.at(-1)!.via!).map((t) => [t.to, t.amount])).toEqual([["home", 10000], ["sp-minji", 40000]]);
    await send(s, "minji", "saveRouter", ["rt-minji", [], "sp-minji", "all"]);
    expect(router(s, "rt-minji").scope).toBeUndefined();
    expect(ops.saveRouter(s, "hana", "rt-club", [], "club-trips", "salary")).not.toBe("");
    expect(() => parseOp({ name: "saveRouter", args: ["rt-minji", [], "sp-minji", "sometimes"] })).toThrow();
  });
});

describe("AC-05.12 a personal rule may point to the router of a group the owner belongs to", () => {
  const setup = () => {
    const s = seed(); // Minji is an active member of the club; its router sends 20% / 30% / rest
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("rt-club", 10)], "sp-minji")).toBe("");
    return s;
  };
  it("splits the share again in the same operation, with the sender as actor and the first split as cause", () => {
    const s = setup();
    const before = { mkt: bal(s, "club-mkt"), mat: bal(s, "club-mat"), trips: bal(s, "club-trips"), n: s.tx.length };
    expect(ops.doDeposit(s, "minji", "rt-minji", 1000000, "Employer", "Salary", true)).toBe("");
    expect(s.tx.length).toBe(before.n + 6); // deposit, two first-level and three second-level transfers
    const dep = s.tx.find((t) => t.payer === "Employer")!;
    const level1 = splitsOf(s, dep.id);
    expect(level1.map((t) => [t.from, t.to, t.amount])).toEqual([["rt-minji", "rt-club", 100000], ["rt-minji", "sp-minji", 900000]]);
    const first = level1[0]!;
    const level2 = splitsOf(s, first.id);
    expect(level2.map((t) => [t.from, t.to, t.amount])).toEqual([
      ["rt-club", "club-mkt", 20000], ["rt-club", "club-mat", 30000], ["rt-club", "club-trips", 50000],
    ]);
    expect(level2.every((t) => t.actor === "minji" && t.via === first.id)).toBe(true);
    expect(level2.every((t) => splitsOf(s, t.id).length === 0)).toBe(true); // never a third level
    expect([bal(s, "rt-minji"), bal(s, "rt-club")]).toEqual([0, 0]);
    expect(bal(s, "club-mkt") - before.mkt).toBe(20000);
    expect(bal(s, "club-mat") - before.mat).toBe(30000);
    expect(bal(s, "club-trips") - before.trips).toBe(50000);
  });
  it("accepts only group routers of the owner's own groups, and no router inside a group router", () => {
    const s = seed();
    expect(ops.saveRouter(s, "grace", "rt-minji", [rule("rt-club")], "sp-minji")).not.toBe("");
    ops.openAccount(s, "grace", "a-g", "spending", "Main");
    ops.createRouter(s, "grace");
    expect(ops.saveRouter(s, "grace", "rt-grace", [rule("rt-club")], "sp-grace")).not.toBe(""); // not a member of the club
    expect(ops.saveRouter(s, "minji", "rt-minji", [rule("rt-joon")], "sp-minji")).not.toBe(""); // someone's personal router
    expect(ops.saveRouter(s, "minji", "rt-minji", [], "rt-club")).not.toBe(""); // not as remainder
    expect(ops.saveRouter(s, "hana", "rt-club", [rule("rt-club")], "club-trips")).not.toBe("");
    expect(ops.saveRouter(s, "hana", "rt-club", [rule("rt-minji")], "club-trips")).not.toBe("");
    // Even a stored rule from a group router to a router would take nothing.
    expect(ruleActive(s, router(s, "rt-club"), rule("rt-minji"))).toBe(false);
  });
  it("makes the rule inactive while the owner is not an active member", () => {
    const s = setup();
    const rt = router(s, "rt-minji");
    expect(ruleActive(s, rt, rt.rules[0]!)).toBe(true);
    ops.leaveGroup(s, "minji", "g-club");
    expect(ruleActive(s, rt, rt.rules[0]!)).toBe(false);
    const club = ["rt-club", "club-mkt", "club-mat", "club-trips"].map((id) => bal(s, id));
    ops.doDeposit(s, "minji", "rt-minji", 1000000, "Employer", "Salary", true);
    expect(splitsOf(s, s.tx.at(-1)!.via!).map((t) => [t.to, t.amount])).toEqual([["sp-minji", 1000000]]);
    expect(["rt-club", "club-mkt", "club-mat", "club-trips"].map((id) => bal(s, id))).toEqual(club);
    // Invited again and accepted: the rule works again.
    ops.invite(s, "hana", "g-club", "minji@example.com", "contributor");
    expect(ruleActive(s, rt, rt.rules[0]!)).toBe(false);
    ops.answerInvite(s, "minji", "g-club", true);
    expect(ruleActive(s, rt, rt.rules[0]!)).toBe(true);
  });
});

describe("AC-04.10 the Couple partner's invitation carries the offered rule", () => {
  const setup = () => {
    const s = seed();
    expect(ops.createGroup(s, "hana", "g1", { template: "couple", name: "Home", visibility: "members", partner: "jiho@example.com", share: 25 })).toBe("");
    return s;
  };
  it("shows the offered rule to the invited partner", () => {
    const s = setup();
    const g = project(s, "jiho")!.groups.find((x) => x.id === "g1")!;
    expect(g.members).toMatchObject([{ user: "jiho", state: "invited", offerMode: "pct", offerValue: 25 }]);
    // Kept in storage.
    expect(fromRows(toRows(s), [], s.seq).groups.find((x) => x.id === "g1")!.members[0]).toMatchObject({ offerMode: "pct", offerValue: 25 });
  });
  it("accepting with the option joins the group and adds the rule in one operation", async () => {
    const s = setup();
    expect(s.routers.some((r) => r.owner === "jiho")).toBe(false);
    expect((await send(s, "jiho", "answerInvite", ["g1", true, true])).error).toBe("");
    expect(view(s, "jiho").groupRole("jiho", s.groups.find((g) => g.id === "g1"))).toBe("payer");
    const rt = router(s, "rt-jiho");
    expect(rt.rules[0]).toEqual({ to: "g1-0", mode: "pct", value: 25 });
    ops.doDeposit(s, "jiho", "rt-jiho", 100000, "Employer", "Salary", true);
    expect(bal(s, "g1-0")).toBe(25000);
  });
  it("accepting without it, or declining, adds no rule", () => {
    const a = setup();
    expect(ops.answerInvite(a, "jiho", "g1", true)).toBe("");
    expect(a.routers.some((r) => r.owner === "jiho")).toBe(false);
    const b = setup();
    expect(ops.answerInvite(b, "jiho", "g1", false, true)).toBe("");
    expect(b.routers.some((r) => r.owner === "jiho")).toBe(false);
    expect(b.groups.find((g) => g.id === "g1")!.members[0]!.state).toBe("declined");
  });
  it("is all or nothing: when the rule can't be added, the invitation stays unanswered", () => {
    const s = seed();
    ops.register(s, "u1", "No Account", "none@example.com", "abcd1234"); // no spending account, so no router
    ops.createGroup(s, "hana", "g1", { template: "couple", name: "Home", visibility: "members", partner: "none@example.com", share: 25 });
    expect(ops.answerInvite(s, "u1", "g1", true, true)).not.toBe("");
    expect(s.groups.find((g) => g.id === "g1")!.members[0]!.state).toBe("invited");
    // An invitation without an offer (club) has no rule to add.
    expect(ops.answerInvite(s, "joon", "g-club", true, true)).not.toBe("");
    expect(s.groups.find((g) => g.id === "g-club")!.members.find((m) => m.user === "joon")!.state).toBe("invited");
  });
});

describe("AC-13.8 a consent request needs a reason, a flag under review, and the reporter or the acting user", () => {
  const setup = () => {
    const s = seed();
    ops.setRole(s, "hana", "g-club", "jiho", "payer");
    ops.doPay(s, "jiho", "club-mat", "Gear Co", "", 5000, "equipment");
    ops.flagTx(s, "hana", "f1", s.tx.at(-1)!.id, "Unknown shop");
    return s;
  };
  it("is rejected while the flag is open and after it is resolved", () => {
    const s = setup();
    expect(ops.requestConsent(s, "admin", "c1", "f1", "jiho", "To verify the payer")).toContain("under review");
    ops.moveFlag(s, "admin", "f1", "review", "Looking");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "jiho", "To verify the payer")).toBe("");
    ops.moveFlag(s, "admin", "f1", "rejected", "Fine");
    expect(ops.requestConsent(s, "admin", "c2", "f1", "hana", "To verify the reporter")).toContain("under review");
    expect(s.consents).toHaveLength(1);
  });
  it("needs a non-empty reason, which the client sees", async () => {
    const s = setup();
    ops.moveFlag(s, "admin", "f1", "review", "Looking");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "jiho", "")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "jiho", "   ")).not.toBe("");
    expect(() => parseOp({ name: "requestConsent", args: ["f1", "jiho"] })).toThrow();
    expect(s.consents).toHaveLength(0);
    expect((await send(s, "admin", "requestConsent", ["f1", "jiho", "To verify the payer"])).error).toBe("");
    expect(project(s, "jiho")!.consents).toMatchObject([{ reason: "To verify the payer", state: "pending" }]);
    expect(project(s, "hana")!.consents).toHaveLength(0);
  });
  it("is allowed only from the flag's reporter or the user who made the transaction", () => {
    const s = setup();
    ops.moveFlag(s, "admin", "f1", "review", "Looking");
    for (const other of ["minji", "seoyeon", "admin", "nobody"]) expect(ops.requestConsent(s, "admin", "c0", "f1", other, "Why"), other).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c1", "f1", "hana", "Why")).toBe(""); // reporter
    expect(ops.requestConsent(s, "admin", "c2", "f1", "jiho", "Why")).toBe(""); // made the payment
  });
});

describe("AC-12.7 an administrator can open a flag on any transaction", () => {
  it("records the administrator as reporter, through the same request a browser sends", async () => {
    const s = seed();
    const t = s.tx.find((x) => x.type === "payment" && x.from === "sp-minji")!; // a personal payment the administrator has no part in
    const balance = bal(s, "sp-minji");
    expect(view(s, "admin").adminSearch({ user: "minji" })).toContain(t);
    const r = await send(s, "admin", "flagTx", [t.id, "Pattern of unusual payments"]);
    expect(r.error).toBe("");
    expect(s.flags).toMatchObject([{ id: r.id, tx: t.id, reporter: "admin", state: "open", reason: "Pattern of unusual payments" }]);
    expect(bal(s, "sp-minji")).toBe(balance);
    expect((await send(s, "admin", "flagTx", [t.id, "Again"])).error).not.toBe(""); // one open flag per transaction
    expect((await send(s, "admin", "flagTx", [t.id, ""])).error).not.toBe("");
    // The usual steps follow, and consent is asked from the client who acted, never from the administrator.
    const f = s.flags[0]!;
    expect(view(s, "admin").flagSubjects(f)).toEqual(["minji"]);
    expect(ops.moveFlag(s, "admin", f.id, "review", "Checking")).toBe("");
    expect(ops.requestConsent(s, "admin", "c1", f.id, "admin", "Why")).not.toBe("");
    expect(ops.requestConsent(s, "admin", "c1", f.id, "minji", "To confirm the payments with you")).toBe("");
  });
  it("still refuses everyone else for a transaction that is not theirs", async () => {
    const s = seed();
    const t = s.tx.find((x) => x.type === "payment" && x.from === "sp-minji")!;
    for (const uid of ["joon", "hana"]) expect((await send(s, uid, "flagTx", [t.id, "Not mine"])).error).not.toBe("");
    expect(s.flags).toHaveLength(0);
  });
});

describe("AC-10.3 every history entry is money in or money out", () => {
  it("in + out = all, with no entry in both, for every kind of account", () => {
    const s = seed();
    ops.doWithdraw(s, "minji", "sp-minji", 10000);
    ops.doTransfer(s, "minji", "sp-minji", "sp-joon", 5000, "");
    ops.doTransfer(s, "minji", "sp-minji", "rt-minji", 20000, "");
    const v = view(s, "minji");
    const sets = [["sp-minji"], ["sv-minji"], ["home"], ["rt-minji"], ["church"], ["rt-club", "club-mkt", "club-mat", "club-trips"], ["sp-minji", "sv-minji"]];
    for (const list of sets) {
      const ids = new Set(list);
      for (const period of ["30", "90", "all"] as const) {
        const all = v.activity(ids, "all", period).map((t) => t.id);
        const inn = v.activity(ids, "in", period).map((t) => t.id);
        const out = v.activity(ids, "out", period).map((t) => t.id);
        expect(inn.length + out.length, list.join()).toBe(all.length);
        expect(new Set([...inn, ...out]).size, list.join()).toBe(all.length);
        expect([...inn, ...out].sort()).toEqual([...all].sort());
      }
    }
    // Transfers out are money out, not only payments.
    const out = v.activity(new Set(["sp-minji"]), "out");
    expect(out.some((t) => t.type === "transfer" && t.to === "sp-joon")).toBe(true);
    expect(out.every((t) => t.from === "sp-minji")).toBe(true);
  });
  it("counts a router split as money in for the receiving account and money out for the router", () => {
    const s = seed();
    ops.doDeposit(s, "minji", "rt-minji", 1000000, "Employer", "Salary", true);
    const v = view(s, "minji");
    const split = s.tx.filter((t) => t.from === "rt-minji" && t.to === "sv-minji").at(-1)!;
    expect(v.activity(new Set(["sv-minji"]), "in")).toContain(split);
    expect(v.activity(new Set(["sv-minji"]), "out")).not.toContain(split);
    expect(v.activity(new Set(["rt-minji"]), "out")).toContain(split);
    expect(v.activity(new Set(["rt-minji"]), "in")).not.toContain(split);
    // What reaches the router is money in for it, and in equals out.
    const sum = (f: "in" | "out") => v.activity(new Set(["rt-minji"]), f).reduce((n, t) => n + t.amount, 0);
    expect(sum("in")).toBe(sum("out"));
  });
});
