import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { endSession, loadBank, mutateBank, resetBankData, sessionUser, startSession } from "./bank.server";
import { SESSION_ENDED, type Bank } from "./core";
import { login, register, viewDetails } from "./ops";
import { project } from "./project";
import { OPS, isOpName, type OpName } from "./registry";

const LOG_IN = "Log in first.";
const newId = (prefix: string) => prefix + crypto.randomUUID().replace(/-/g, "").slice(0, 12);

export type BankResult = { bank: Bank | null; expired?: boolean };
export type DetailsResult = { error: string; name: string; email: string; bank?: Bank | null };
export type OpResult = { error: string; id: string; bank?: Bank | null };

/** The bank as the logged-in user may see it; null for a visitor. */
export const getBank = createServerFn({ method: "GET" }).handler(async (): Promise<BankResult> => {
  const { uid, expired } = await sessionUser();
  if (!uid) return { bank: null, ...(expired ? { expired: true } : {}) };
  const { bank } = await loadBank();
  return { bank: project(bank, uid) };
});

/** Run one operation as the logged-in user. Rejected operations change nothing. */
export const bankOp = createServerFn({ method: "POST" })
  .inputValidator((d: { name: string; args: unknown[] }) => {
    const { name, args } = z.object({ name: z.string().max(40), args: z.array(z.unknown()).max(8) }).parse(d);
    if (!isOpName(name)) throw new Error("Unknown operation");
    return { name, args: OPS[name].schema.parse(args) as unknown[] };
  })
  .handler(async ({ data }): Promise<OpResult> => {
    const { uid, expired } = await sessionUser();
    if (!uid) return { error: expired ? SESSION_ENDED : LOG_IN, id: "", bank: null };
    const op = OPS[data.name as OpName];
    const run = op.run as (s: Bank, uid: string, args: unknown[], id: string) => string;
    const id = op.idPrefix ? newId(op.idPrefix) : "";
    return mutateBank<OpResult>((bank) => {
      if (!bank.users.some((u) => u.id === uid)) return { save: false, result: { error: LOG_IN, id: "", bank: null } };
      const error = run(bank, uid, data.args, id);
      if (error) return { save: false, result: { error, id: "" } };
      return { save: true, result: { error: "", id, bank: project(bank, uid) } };
    });
  });

export const bankLogin = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; password: string }) => z.object({ email: z.string().max(200), password: z.string().max(200) }).parse(d))
  .handler(async ({ data }): Promise<OpResult> => {
    // The attempt is always saved, whether it succeeds or not.
    const out = await mutateBank((bank) => {
      const error = login(bank, data.email, data.password);
      return { save: true, result: { error, uid: error ? null : bank.me, bank: error || !bank.me ? null : project(bank, bank.me) } };
    });
    if (out.error || !out.uid) return { error: out.error || "Login failed.", id: "" };
    await startSession(out.uid);
    return { error: "", id: out.uid, bank: out.bank };
  });

export const bankRegister = createServerFn({ method: "POST" })
  .inputValidator((d: { name: string; email: string; password: string }) => z.object({ name: z.string().max(100), email: z.string().max(200), password: z.string().max(200) }).parse(d))
  .handler(async ({ data }): Promise<OpResult> => {
    const id = newId("u");
    const out = await mutateBank((bank) => {
      const error = register(bank, id, data.name, data.email, data.password);
      return { save: !error, result: { error, bank: error ? null : project(bank, id) } };
    });
    if (out.error) return { error: out.error, id: "" };
    await startSession(id);
    return { error: "", id, bank: out.bank };
  });

export const bankLogout = createServerFn({ method: "POST" }).handler(async () => {
  await endSession();
  return { ok: true };
});

/** A client's unmasked details, for an administrator holding a valid consent. Every display is logged. */
export const bankDetails = createServerFn({ method: "POST" })
  .inputValidator((d: { flag: string; subject: string }) => z.object({ flag: z.string().max(80), subject: z.string().max(80) }).parse(d))
  .handler(async ({ data }): Promise<DetailsResult> => {
    const { uid, expired } = await sessionUser();
    if (!uid) return { error: expired ? SESSION_ENDED : LOG_IN, name: "", email: "", bank: null };
    return mutateBank<DetailsResult>((bank) => {
      const error = viewDetails(bank, uid, data.flag, data.subject);
      const u = bank.users.find((x) => x.id === data.subject);
      if (error || !u) return { save: false, result: { error: error || "Not found.", name: "", email: "" } };
      return { save: true, result: { error: "", name: u.name, email: u.email, bank: project(bank, uid) } };
    });
  });

/** Administrators only: put the example data back. */
export const bankReset = createServerFn({ method: "POST" }).handler(async (): Promise<OpResult> => {
  const { uid } = await sessionUser();
  const { bank } = await loadBank();
  if (!uid || !bank.users.find((u) => u.id === uid)?.admin) return { error: "Only an administrator can do this.", id: "" };
  await resetBankData();
  const fresh = await loadBank();
  return { error: "", id: "", bank: project(fresh.bank, uid) };
});
