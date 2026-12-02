/* Password storage: scrypt on the server, the old format still accepted and
   replaced at the next successful login, and nothing of it sent to a browser. */

import { describe, expect, it } from "vitest";

import { DEMO_PASSWORD, seedBase as seed, type Bank } from "@/lib/bank/core";
import * as ops from "@/lib/bank/ops";
import { legacyHash, scryptPasswords } from "@/lib/bank/passwords.server";
import { project } from "@/lib/bank/project";
import { parseOp, runOp } from "@/lib/bank/run";
import { bankStore, fromRows, toRows, type Backend, type Changes, type Row, type Table } from "@/lib/bank/storage";

const FORMAT = /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/; // 16-byte salt, 64-byte key
const user = (s: Bank, id: string) => s.users.find((u) => u.id === id)!;

/** Puts a user back into the format of earlier versions. */
function makeOld(s: Bank, id: string, pw: string) {
  const u = user(s, id);
  u.salt = "00112233445566778899aabbccddeeff";
  u.hash = legacyHash(pw, u.salt);
  return { salt: u.salt, hash: u.hash };
}

describe("AC-01.5 passwords are stored as scrypt hashes", () => {
  it("gives two users with the same password different hashes, in the form scrypt$<salt>$<hash>", () => {
    const s = seed();
    expect(ops.register(s, "u1", "A One", "a1@example.com", "abcd1234")).toBe("");
    expect(ops.register(s, "u2", "A Two", "a2@example.com", "abcd1234")).toBe("");
    const [a, b] = [user(s, "u1"), user(s, "u2")];
    expect(a.hash).toMatch(FORMAT);
    expect(b.hash).toMatch(FORMAT);
    expect(a.hash).not.toBe(b.hash);
    expect(a.hash!.split("$")[1]).not.toBe(b.hash!.split("$")[1]); // different salts
    expect(a.salt).toBeUndefined();
    expect(JSON.stringify(s.users)).not.toContain("abcd1234");
    // The example users share one demo password and still differ.
    const demo = s.users.filter((u) => !u.created).map((u) => u.hash);
    expect(new Set(demo).size).toBe(demo.length);
    expect(ops.login(s, "a1@example.com", "abcd1234")).toBe("");
    expect(ops.login(s, "a2@example.com", "abcd12345")).toBe(ops.LOGIN_FAILED);
  });

  it("uses scrypt with N=16384, r=8, p=1 and a 64-byte key", async () => {
    const { scryptSync } = await import("node:crypto");
    const stored = scryptPasswords.hash("abcd1234");
    const [, salt, key] = stored.split("$");
    expect(scryptSync("abcd1234", Buffer.from(salt!, "hex"), 64, { N: 16384, r: 8, p: 1 }).toString("hex")).toBe(key);
    expect(scryptPasswords.verify("abcd1234", { hash: stored })).toBe(true);
    expect(scryptPasswords.verify("abcd1235", { hash: stored })).toBe(false);
    expect(scryptPasswords.verify("abcd1234", { hash: "scrypt$zz$zz" })).toBe(false);
    expect(scryptPasswords.verify("abcd1234", {})).toBe(false);
  });
});

describe("users stored in the old format", () => {
  it("can still log in, and are stored in the new format from then on", () => {
    const s = seed();
    const old = makeOld(s, "minji", DEMO_PASSWORD);
    expect(ops.login(s, "minji@example.com", DEMO_PASSWORD)).toBe("");
    expect(s.me).toBe("minji");
    const u = user(s, "minji");
    expect(u.hash).toMatch(FORMAT);
    expect(u.hash).not.toContain(old.hash);
    expect(u.salt).toBeUndefined();
    // The upgraded hash keeps working, and the wrong password keeps failing.
    expect(ops.login(s, "minji@example.com", DEMO_PASSWORD)).toBe("");
    expect(ops.login(s, "minji@example.com", "wrong-pass1")).toBe(ops.LOGIN_FAILED);
  });

  it("are left in the old format by a failed login", () => {
    const s = seed();
    const old = makeOld(s, "minji", DEMO_PASSWORD);
    expect(ops.login(s, "minji@example.com", "wrong-pass1")).toBe(ops.LOGIN_FAILED);
    expect(user(s, "minji")).toMatchObject(old);
  });

  it("lose the old salt and hash in storage once upgraded", () => {
    const s = seed();
    const old = makeOld(s, "minji", DEMO_PASSWORD);
    expect(toRows(s).users.find((r) => r.id === "minji")).toMatchObject(old);
    ops.login(s, "minji@example.com", DEMO_PASSWORD);
    const row = toRows(s).users.find((r) => r.id === "minji")!;
    expect(row["salt"]).toBeNull();
    expect(row["hash"]).toMatch(FORMAT);
    expect(JSON.stringify(toRows(s))).not.toContain(old.hash);
  });
});

describe("the browser never receives a salt or a hash", () => {
  const leaks = (s: Bank, out: unknown) => {
    const text = JSON.stringify(out);
    if (/scrypt\$|"salt"|"hash"/.test(text)) return true;
    return s.users.some((u) => (u.hash && text.includes(u.hash)) || (u.salt && text.includes(u.salt)));
  };

  it("in no user's view, the administrator's included, in either format", () => {
    const s = seed();
    makeOld(s, "joon", DEMO_PASSWORD);
    ops.register(s, "u1", "A One", "a1@example.com", "abcd1234");
    expect(s.users.every((u) => u.hash)).toBe(true);
    for (const u of s.users) expect(leaks(s, project(s, u.id))).toBe(false);
  });

  it("in no result of an operation sent to the server", async () => {
    let tables = toRows(seed()) as Record<Table, Row[]>;
    let version = 1;
    const backend: Backend = {
      load: async () => ({ version, seq: 0, admins: ["admin"], tables: JSON.parse(JSON.stringify(tables)) }),
      apply: async (expected, _seq, changes: Changes) => {
        if (expected !== version) return false;
        for (const [name, c] of Object.entries(changes) as [Table, { put: Row[]; del: string[] }][]) {
          const gone = new Set([...c.del, ...c.put.map((r) => r.id)]);
          tables = { ...tables, [name]: [...tables[name].filter((r) => !gone.has(r.id)), ...c.put] };
        }
        version++;
        return true;
      },
    };
    const st = bankStore(backend, seed);
    const s = fromRows(tables, ["admin"], 0);
    for (const uid of ["minji", "admin"]) {
      const out = await runOp({ uid, expired: false }, parseOp({ name: "transfer", args: ["sp-minji", "sv-minji", 1000, ""] }), st.mutateBank);
      expect(leaks(s, out)).toBe(false);
    }
  });
});
