import type { ReactNode } from "react";

import { ROLES, won, type Group, type View } from "@/lib/bank/core";

import { CopyNo, TemplateChip, VisChip } from "./ui";

export function GroupHead({ v, g, back }: { v: View; g: Group; back: ReactNode }) {
  const role = v.groupRole(v.me, g);
  const rt = v.groupRouter(g.id);
  return (
    <>
      {back}
      <section className="acct-head t-owt">
        <div>
          <div className="acct-chips"><TemplateChip g={g} /><span className="role">{role ? ROLES[role] : ""}</span><VisChip g={g} /></div>
          <h1>{g.name}</h1>
          <CopyNo no={v.groupNumber(g)} title="Copy number" />
          <div className="muted small">
            {rt ? "Group number: payments to it are split into the accounts below. " : ""}
            {g.owner !== v.me ? `Owned by ${v.user(g.owner)?.name ?? ""}` : ""}
          </div>
        </div>
        <div className="acct-bal"><span>Group balance</span><strong>{won(v.groupBalance(g.id))}</strong></div>
      </section>
    </>
  );
}
