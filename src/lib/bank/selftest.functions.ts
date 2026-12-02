import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { loadBank, mutateBank, sessionUser } from "./bank.server";
import { parseOp, runOp } from "./run";
import { CHECKS, RUNS, clean, facts, fixture, ledgerCheck, stepRequest, type Facts, type Line } from "./selftest";
import type { Mutate } from "./storage";

/* The self-test runs through the same save path as every operation
   (mutateBank and bank_apply). Only an administrator may start it, and a
   request can name nothing but a check and a request number: the test users
   and accounts are fixed on the server. */

const DENIED = "Only an administrator can do this.";
const check = z.object({ check: z.enum(CHECKS) });

/** mutateBank for the logged-in administrator, counting how often a save had to be re-run. */
async function adminMutate() {
  const { uid } = await sessionUser();
  let calls = 0;
  const mutate: Mutate = (fn) =>
    mutateBank((bank) => {
      if (!uid || !bank.users.find((u) => u.id === uid)?.admin) throw new Error(DENIED);
      calls += 1;
      return fn(bank);
    });
  return { mutate, retries: () => Math.max(0, calls - 1) };
}

/** Create the test users, accounts and money a check starts from. */
export const selfTestBegin = createServerFn({ method: "POST" })
  .inputValidator((d: { check: string }) => check.parse(d))
  .handler(async ({ data }) => {
    const { mutate } = await adminMutate();
    await mutate((bank) => {
      fixture(bank, data.check);
      return { save: true, result: null };
    });
    return { ok: true };
  });

/** One request of a check, run as a test user exactly like a client's own request. */
export const selfTestStep = createServerFn({ method: "POST" })
  .inputValidator((d: { check: string; i: number }) => check.extend({ i: z.number().int().min(0).max(RUNS - 1) }).parse(d))
  .handler(async ({ data }): Promise<{ error: string; retries: number }> => {
    const { mutate, retries } = await adminMutate();
    const { uid, name, args } = stepRequest(data.check, data.i);
    const r = await runOp({ uid, expired: false }, parseOp({ name, args }), mutate);
    return { error: r.error, retries: retries() };
  });

/** What the database holds after a check; the test data is removed in the same save. */
export const selfTestEnd = createServerFn({ method: "POST" }).handler(async (): Promise<Facts> => {
  const { mutate } = await adminMutate();
  return mutate((bank) => {
    const result = facts(bank);
    return { save: clean(bank), result };
  });
});

/** NFR-02 on the whole ledger. Reads only. */
export const selfTestLedger = createServerFn({ method: "POST" }).handler(async (): Promise<Line[]> => {
  const { uid } = await sessionUser();
  const { bank } = await loadBank();
  if (!uid || !bank.users.find((u) => u.id === uid)?.admin) throw new Error(DENIED);
  return ledgerCheck(bank);
});
