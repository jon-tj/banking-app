import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { Actions, ActivityCard, BackLink, CopyNo, Icon, Missing, TypeChip } from "@/components/bank/ui";
import { won } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/account/$id")({
  head: () => pageHead("Account", "Balance, activity and router rules for one of your FBD Bank accounts."),
  component: AccountPage,
});

function AccountPage() {
  const { id } = Route.useParams();
  const v = useAuthed();
  const navigate = useNavigate();
  const a = v?.acct(id);
  const groupId = a?.group;
  // A group account is shown on its group's page.
  useEffect(() => {
    if (groupId) void navigate({ to: "/group/$id", params: { id: groupId }, search: { acct: id }, replace: true });
  }, [groupId, id, navigate]);
  if (!v || groupId) return null;
  if (!a || a.owner !== v.me) return <Missing />;

  const me = v.me;
  const rt = v.routerOf(me);
  const rules = rt
    ? [
        ...rt.rules.filter((r) => r.to === a.id).map((r) => (r.mode === "pct" ? `${r.value}% of each income` : `${won(r.value)} of each income`)),
        ...(rt.rest === a.id ? ["Whatever is left after the other rules"] : []),
      ]
    : [];
  const depWhy = v.depositBlock(me, a);
  const payWhy = v.payBlock(me, a);

  return (
    <>
      <BackLink to="/home">Accounts</BackLink>
      <section className={`acct-head t-${a.type}`}>
        <div>
          <div className="acct-chips"><TypeChip a={a} /><span className="role">Owner</span></div>
          <h1>{a.name}</h1>
          <CopyNo no={a.no} />
        </div>
        <div className="acct-bal"><span>Balance</span><strong>{won(v.balance(a.id))}</strong></div>
      </section>
      <Actions list={[
        { ic: "download", text: "Deposit", allowed: !depWhy, why: depWhy, primary: true, link: (c, k) => <Link className={c} to="/deposit" search={{ to: a.id }}>{k}</Link> },
        { ic: "arrows", text: "Transfer", link: (c, k) => <Link className={c} to="/transfer" search={{ from: a.id }}>{k}</Link> },
        { ic: "send", text: "Pay", allowed: !payWhy, why: payWhy, link: (c, k) => <Link className={c} to="/pay" search={{ from: a.id }}>{k}</Link> },
      ]} />
      <p className="note">
        <Icon name="info" />
        <span>
          {a.type === "savings"
            ? "Savings can’t receive deposits or make payments, and only move between your own accounts. Fill it from spending, or point a router rule here."
            : "Spending accounts accept deposits and payments. Anyone can send money here using the account number."}
        </span>
      </p>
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
