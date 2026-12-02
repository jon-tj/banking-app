/* What the server does with a request to run an operation, apart from
   finding out who is asking. Kept free of server-only imports so tests can
   send it the same requests a browser could. */

import { z } from "zod";

import { SESSION_ENDED, type Bank } from "./core";
import { project } from "./project";
import { OPS, isOpName, type OpName } from "./registry";
import type { Mutate } from "./storage";

export const LOG_IN = "Log in first.";
export type OpResult = { error: string; id: string; bank?: Bank | null };
export type OpRequest = { name: OpName; args: unknown[] };

/** Rejects anything that is not a known operation with arguments of the right shape. */
export function parseOp(d: unknown): OpRequest {
  const { name, args } = z.object({ name: z.string().max(40), args: z.array(z.unknown()).max(8) }).parse(d);
  if (!isOpName(name)) throw new Error("Unknown operation");
  return { name, args: OPS[name].schema.parse(args) as unknown[] };
}

const newId = (prefix: string) => prefix + crypto.randomUUID().replace(/-/g, "").slice(0, 12);

/** Run one operation as the session's user. The user comes from the session, never from the request. */
export function runOp(who: { uid: string | null; expired: boolean }, data: OpRequest, mutate: Mutate): Promise<OpResult> {
  const { uid } = who;
  if (!uid) return Promise.resolve({ error: who.expired ? SESSION_ENDED : LOG_IN, id: "", bank: null });
  const op = OPS[data.name];
  const run = op.run as (s: Bank, uid: string, args: unknown[], id: string) => string;
  const id = op.idPrefix ? newId(op.idPrefix) : "";
  return mutate<OpResult>((bank) => {
    if (!bank.users.some((u) => u.id === uid)) return { save: false, result: { error: LOG_IN, id: "", bank: null } };
    const error = run(bank, uid, data.args, id);
    if (error) return { save: false, result: { error, id: "" } };
    return { save: true, result: { error: "", id, bank: project(bank, uid) } };
  });
}
