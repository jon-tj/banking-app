/* Server-only storage for the bank: the records, the sessions and the roles.
   The tables are closed to browsers; only this code reads and writes them,
   and only after it has established who is asking. */

import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import { SESSION_MS, seed, type Bank } from "./core";
import { sha256 } from "./hash";
import { setPasswords } from "./passwords";
import { scryptPasswords } from "./passwords.server";
import { resetKeeping } from "./selftest";
import { bankStore, type Backend, type Snapshot } from "./storage";

const COOKIE = "fbd_session";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* One table per collection (bank_users, bank_accounts, ...). Two database
   functions do the work: bank_load reads every table at one moment, and
   bank_apply writes the changed rows and raises the version in a single
   transaction, refusing when someone else saved first. Administrator rights
   come from bank_roles, never from the user rows. */
const backend: Backend = {
  async load() {
    // Plugged in here, by a call, on the way every request takes: the production
    // build drops an import that is there only for its side effect.
    setPasswords(scryptPasswords);
    const { data, error } = await (await db()).rpc("bank_load");
    if (error) throw new Error("Could not read the bank");
    const snap = data as unknown as Omit<Snapshot, "version"> & { version: number | null };
    return snap.version === null ? null : { ...snap, version: Number(snap.version), seq: Number(snap.seq) };
  },
  async apply(expected, seq, changes) {
    const { data, error } = await (await db()).rpc("bank_apply", { expected, seq_in: seq, changes: JSON.parse(JSON.stringify(changes)) });
    if (error) throw new Error("Could not save the bank");
    return data === true;
  },
};

// First start: the bank kept as one record by earlier versions is carried
// over; without one, the example data (which depends on today's date) is created.
async function firstBank(): Promise<Bank> {
  const { data } = await (await db()).from("bank_state").select("data").eq("id", 1).maybeSingle();
  if (!data) return seed();
  const old = data.data as unknown as Partial<Bank>;
  return { ...seed(), accounts: [], groups: [], routers: [], tx: [], users: [], ...old } as Bank;
}

const store = bankStore(backend, firstBank);
export const loadBank = store.loadBank;
export const mutateBank = store.mutateBank;

export async function resetBankData() {
  await mutateBank((bank) => {
    resetKeeping(bank, seed()); // a self-test that is running keeps its rows
    return { save: true, result: null };
  });
}

/* ---------- sessions ---------- */

const cookieOptions = { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" }; // the preview iframe drops Lax cookies

export async function startSession(userId: string) {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await (await db()).from("bank_sessions").insert({ token_hash: sha256(token), user_id: userId, last_seen: Date.now() });
  if (error) throw new Error("Could not start the session");
  setCookie(COOKIE, token, { ...cookieOptions, maxAge: 60 * 60 * 24 });
}

export async function endSession() {
  const token = getCookie(COOKIE);
  if (token) await (await db()).from("bank_sessions").delete().eq("token_hash", sha256(token));
  deleteCookie(COOKIE, cookieOptions);
}

/**
 * Who is asking. Every call counts as a request of the session: it ends the
 * session when more than 30 minutes passed since the previous one, by
 * comparing stored times; no scheduled job is involved.
 */
export async function sessionUser(): Promise<{ uid: string | null; expired: boolean }> {
  const token = getCookie(COOKIE);
  if (!token) return { uid: null, expired: false };
  const sb = await db();
  const hash = sha256(token);
  const now = Date.now();
  const { data } = await sb
    .from("bank_sessions")
    .update({ last_seen: now })
    .eq("token_hash", hash)
    .gte("last_seen", now - SESSION_MS)
    .select("user_id");
  const row = data?.[0];
  if (row) return { uid: row.user_id, expired: false };
  const { data: old } = await sb.from("bank_sessions").delete().eq("token_hash", hash).select("user_id");
  deleteCookie(COOKIE, cookieOptions);
  return { uid: null, expired: !!old?.length };
}
