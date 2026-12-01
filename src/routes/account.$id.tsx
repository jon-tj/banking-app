import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Actions, ActivityCard, BackLink, CopyNo, Icon, Missing, TypeChip } from "@/components/bank/ui";
import { won } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/account/$id")({
  head: () => pageHead("Account", "Balance, activity and router rules for one of your FBD Bank accounts."),
  component: AccountPage,
});

function AccountPage() {
  const { id } = Route.useParams();
  const v = useAuthed();
  const act = useAct();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<string | null>(null);
  const a = v?.acct(id);
  const groupId = a?.group;
  const member = !!groupId && !!v?.groupRole(v.me, v.group(groupId));
  // A group account is shown on its group's page.
  useEffect(() => {
    if (member && groupId) void navigate({ to: "/group/$id", params: { id: groupId }, search: { acct: id }, replace: true });
  }, [member, groupId, id, navigate]);
  if (!v || member) return null;
  if (!a || a.owner !== v.me) return <Missing />;

  const me = v.me;
  const rt = v.routerOf(me);
  const rules = rt
    ? [
        ...rt.rules.flatMap((r, i) => (r.to !== a.id ? [] : [r.mode === "pct" ? `${r.value}% of ${i ? "what is left of " : ""}each income` : `${won(r.value)} of each income`])),
        ...(rt.rest === a.id ? ["Whatever is left after the other rules"] : []),
      ]
    : [];
  const depWhy = v.depositBlock(me, a);
  const payWhy = v.payBlock(me, a);
  const closeWhy = v.closeBlock(a);

  const rename = async (ev: FormEvent) => {
    ev.preventDefault();
    if (renaming === null) return;
    if (renaming.trim() === a.name || (await act("renameAccount", [a.id, renaming], `Renamed to ${renaming.trim()}`)) !== null) setRenaming(null);
  };
  const close = async () => {
    if ((await act("closeAccount", [a.id], `${a.name} closed`)) !== null) void navigate({ to: "/home" });
  };

  return (
    <>
      <BackLink to="/home">Accounts</BackLink>
      <section className={`acct-head t-${a.type}`}>
        <div>
          <div className="acct-chips"><TypeChip a={a} /><span className="role">Owner</span>{a.closed && <span className="role declined">Closed</span>}</div>
          {renaming === null ? <h1>{a.name}</h1> : (
            <form className="rename" style={{ margin: "10px 0 6px" }} onSubmit={(ev) => void rename(ev)}>
              <input autoFocus aria-label="New name for this account" maxLength={60} value={renaming} onChange={(e) => setRenaming(e.target.value)} />
              <button className="btn primary">Save</button>
              <button type="button" className="btn" onClick={() => setRenaming(null)}>Cancel</button>
            </form>
          )}
          <CopyNo no={a.no} />
        </div>
        <div className="acct-bal"><span>Balance</span><strong>{won(v.balance(a.id))}</strong></div>
      </section>
      {a.closed ? (
        <p className="note" style={{ marginTop: 16 }}><Icon name="lock" /><span>This account is closed. Its history is kept, and it can’t send or receive money.</span></p>
      ) : (
        <>
          <Actions list={[
            { ic: "download", text: "Deposit", allowed: !depWhy, why: depWhy, primary: true, link: (c, k) => <Link className={c} to="/deposit" search={{ to: a.id }}>{k}</Link> },
            { ic: "arrows", text: "Transfer", link: (c, k) => <Link className={c} to="/transfer" search={{ from: a.id }}>{k}</Link> },
            { ic: "send", text: "Pay", allowed: !payWhy, why: payWhy, link: (c, k) => <Link className={c} to="/pay" search={{ from: a.id }}>{k}</Link> },
            { ic: "pen", text: "Rename", link: (c, k) => <button type="button" className={c} onClick={() => setRenaming(a.name)}>{k}</button> },
            { ic: "trash", text: "Close account", allowed: !closeWhy, why: closeWhy, link: (c, k) => <button type="button" className={c} onClick={() => void close()}>{k}</button> },
          ]} />
          <p className="note">
            <Icon name="info" />
            <span>
              {a.type === "savings"
                ? "Savings can’t receive deposits or make payments, and only move between your own accounts. Fill it from spending, or point a router rule here."
                : "Spending accounts accept deposits and payments. Anyone can send money here using the account number."}
            </span>
          </p>
        </>
      )}
      <div className="two-col">
        <ActivityCard key={a.id} v={v} ids={new Set([a.id])} />
        <aside className="card side">
          <h3><Icon name="split" /> Router</h3>
          {rules.length ? (
            <ul className="checklist">{rules.map((r) => <li key={r}><Icon name="check" className="ok" /><span>{r}</span></li>)}</ul>
          ) : (
            <p className="muted small">No router rule sends money here.</p>
          )}
          <Link className="btn block" to="/router">{rt ? "Edit router rules" : "Set up a router"}</Link>
        </aside>
      </div>
    </>
  );
}
