/* The operations a logged-in user can ask the server to run, each with the
   shape of its arguments. The server validates the arguments against the
   schema, then the operation authorises the user itself. */

import { z } from "zod";

import type { Bank } from "./core";
import * as ops from "./ops";

const id = z.string().min(1).max(80);
const text = z.string().max(200);
const amount = z.number().int();
const rule = z.object({ to: z.string().max(80), mode: z.enum(["pct", "fixed"]), value: z.number().int() });
const vis = z.enum(["members", "private"]);

function def<S extends z.ZodType>(schema: S, run: (s: Bank, uid: string, a: z.infer<S>, newId: string) => string, idPrefix = "") {
  return { schema, run, idPrefix };
}

export const OPS = {
  openAccount: def(z.tuple([z.enum(["spending", "savings"]), text]), (s, u, [type, name], nid) => ops.openAccount(s, u, nid, type, name), "a"),
  renameAccount: def(z.tuple([id, text]), (s, u, [aid, name]) => ops.renameAccount(s, u, aid, name)),
  closeAccount: def(z.tuple([id]), (s, u, [aid]) => ops.closeAccount(s, u, aid)),
  createGroup: def(
    z.tuple([
      z.object({
        template: z.enum(["couple", "club", "church", "custom"]),
        name: text,
        visibility: vis,
        partner: text.optional(),
        share: z.number().int().optional(),
        budgets: z.array(z.object({ name: text, pct: z.number().int() })).max(30).optional(),
      }),
    ]),
    (s, u, [cfg], nid) => ops.createGroup(s, u, nid, cfg),
    "g",
  ),
  createRouter: def(z.tuple([]), (s, u) => ops.createRouter(s, u)),
  createGroupRouter: def(z.tuple([id]), (s, u, [gid]) => ops.createGroupRouter(s, u, gid)),
  addRule: def(z.tuple([id, z.enum(["pct", "fixed"]), amount]), (s, u, [to, mode, value]) => ops.addRule(s, u, to, mode, value)),
  saveRouter: def(
    z.tuple([id, z.array(rule).max(50), z.string().max(80), z.enum(["all", "salary"]).optional()]),
    (s, u, [rid, rules, rest, scope]) => ops.saveRouter(s, u, rid, rules, rest, scope),
  ),
  invite: def(z.tuple([id, text, text]), (s, u, [gid, email, role]) => ops.invite(s, u, gid, email, role)),
  removeMember: def(z.tuple([id, id]), (s, u, [gid, user]) => ops.removeMember(s, u, gid, user)),
  setRole: def(z.tuple([id, id, text]), (s, u, [gid, user, role]) => ops.setRole(s, u, gid, user, role)),
  setVisibility: def(z.tuple([id, vis]), (s, u, [gid, v]) => ops.setVisibility(s, u, gid, v)),
  addGroupAccount: def(z.tuple([id, text]), (s, u, [gid, name], nid) => ops.addGroupAccount(s, u, gid, nid, name), "a"),
  answerInvite: def(z.tuple([id, z.boolean(), z.boolean().optional()]), (s, u, [gid, accept, withRule]) => ops.answerInvite(s, u, gid, accept, !!withRule)),
  leaveGroup: def(z.tuple([id]), (s, u, [gid]) => ops.leaveGroup(s, u, gid)),
  dissolveGroup: def(z.tuple([id]), (s, u, [gid]) => ops.dissolveGroup(s, u, gid)),
  transfer: def(z.tuple([id, id, amount, text]), (s, u, [from, to, amt, memo]) => ops.doTransfer(s, u, from, to, amt, memo)),
  deposit: def(z.tuple([id, amount, text, text, z.boolean().optional()]), (s, u, [to, amt, payer, memo, salary]) => ops.doDeposit(s, u, to, amt, payer, memo, !!salary)),
  pay: def(z.tuple([id, text, text, amount, z.string().max(40)]), (s, u, [from, payee, ref, amt, category]) => ops.doPay(s, u, from, payee, ref, amt, category)),
  withdraw: def(z.tuple([id, amount]), (s, u, [from, amt]) => ops.doWithdraw(s, u, from, amt)),
  flagTx: def(z.tuple([id, z.string().max(500)]), (s, u, [tx, reason], nid) => ops.flagTx(s, u, nid, tx, reason), "f"),
  moveFlag: def(z.tuple([id, z.enum(["review", "confirmed", "rejected"]), z.string().max(500)]), (s, u, [fid, to, note]) => ops.moveFlag(s, u, fid, to, note)),
  requestConsent: def(z.tuple([id, id, z.string().max(500)]), (s, u, [fid, subject, reason], nid) => ops.requestConsent(s, u, nid, fid, subject, reason), "c"),
  decideConsent: def(z.tuple([id, z.boolean()]), (s, u, [cid, grant]) => ops.decideConsent(s, u, cid, grant)),
  revokeConsent: def(z.tuple([id]), (s, u, [cid]) => ops.revokeConsent(s, u, cid)),
};

export type OpName = keyof typeof OPS;
export type OpArgs<K extends OpName> = z.infer<(typeof OPS)[K]["schema"]>;
export const isOpName = (n: string): n is OpName => Object.hasOwn(OPS, n);
