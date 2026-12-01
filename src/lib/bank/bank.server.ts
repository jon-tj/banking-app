/* Server-only storage for the bank: the records, the sessions and the roles.
   The tables are closed to browsers; only this code reads and writes them,
   and only after it has established who is asking. */

import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import { SESSION_MS, seed, type Bank } from "./core";
import { sha256 } from "./hash";

const COOKIE = "fbd_session";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

// Administrator rights live in their own table, never on the user record.
function withRoles(bank: Bank, admins: Set<string>): Bank {
  for (const u of bank.users) {
    if (admins.has(u.id)) u.admin = true;
    else delete u.admin;
  }
  return bank;
}
function withoutRoles(bank: Bank): Bank {
  return { ...bank, me: null, users: bank.users.map(({ admin: _admin, ...u }) => u) };
}

async function admins() {
  const { data, error } = await (await db()).from("bank_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error("Could not read roles");
  return new Set(data.map((r) => r.user_id));
}

export async function loadBank(): Promise<{ bank: Bank; version: number }> {
  const sb = await db();
  for (let attempt = 0; attempt < 2; attempt++) {
    const [{ data, error }, roles] = await Promise.all([
      sb.from("bank_state").select("version, data").eq("id", 1).maybeSingle(),
      admins(),
    ]);
    if (error) throw new Error("Could not read the bank");
    if (data) return { bank: withRoles(data.data as unknown as Bank, roles), version: Number(data.version) };
    // First start: the example data depends on today's date, so it is created here once.
    await sb.from("bank_state").upsert(
      { id: 1, version: 0, data: JSON.parse(JSON.stringify(withoutRoles(seed()))) },
      { onConflict: "id", ignoreDuplicates: true },
    );
  }
  throw new Error("Could not start the bank");
}

/**
 * Apply a change atomically. `fn` works on a fresh copy and says whether to
 * save it. The save only succeeds if nobody else saved in between; otherwise
 * the change is re-run on the newer state, so simultaneous requests are
 * applied one after another and no update is lost.
 */
export async function mutateBank<T>(fn: (bank: Bank) => { save: boolean; result: T }): Promise<T> {
  const sb = await db();
  for (let attempt = 0; attempt < 60; attempt++) {
    const { bank, version } = await loadBank();
    const { save, result } = fn(bank);
    if (!save) return result;
    const { data, error } = await sb
      .from("bank_state")
      .update({ data: JSON.parse(JSON.stringify(withoutRoles(bank))), version: version + 1, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .eq("version", version)
      .select("version");
    if (error) throw new Error("Could not save the bank");
    if (data.length) return result;
    await new Promise((r) => setTimeout(r, 10 + Math.random() * 40 * Math.min(attempt + 1, 6)));
  }
  throw new Error("The bank is busy. Try again.");
}

export async function resetBankData() {
  const sb = await db();
  const { version } = await loadBank();
  await sb.from("bank_state").update({ data: JSON.parse(JSON.stringify(withoutRoles(seed()))), version: version + 1 }).eq("id", 1);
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
