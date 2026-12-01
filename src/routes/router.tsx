import { Link, createFileRoute } from "@tanstack/react-router";

import { RouterEditor } from "@/components/bank/RouterEditor";
import { BackLink, CopyNo, Icon } from "@/components/bank/ui";
import { makeNo } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, update, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/router")({
  head: () => pageHead("Router", "A virtual account number that splits every income between your accounts and your groups."),
  component: RouterPage,
});

function RouterPage() {
  const v = useAuthed();
  if (!v) return null;
  const me = v.me;
  const rt = v.routerOf(me);
  const spendings = v.myPersonal().filter((a) => a.type === "spending");

  if (!rt) {
    const first = spendings[0];
    return (
      <div className="narrow wide">
        <div className="router-intro card">
          <span className="type-ic big t-router"><Icon name="split" /></span>
          <h1 className="page-title">Router</h1>
          <p className="lead">
            A router is a virtual account number. Whatever lands in it is split right away: a percentage or a fixed amount
            to each account you choose, and the rest to your spending account.
          </p>
          <p className="muted">Use it as your salary account to fund your savings and your groups automatically.</p>
          {first ? (
            <button type="button" className="btn primary" onClick={() => {
              update((s) => { s.routers.push({ id: "rt-" + me, owner: me, no: makeNo("router"), rest: first.id, rules: [] }); });
              toast("Router created");
            }}><Icon name="plus" /> Create my router</button>
          ) : (
            <>
              <p className="note"><Icon name="info" /> You need a spending account first, to receive what’s left over.</p>
              <Link className="btn primary" to="/new"><Icon name="plus" /> Open a spending account</Link>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <RouterEditor key={JSON.stringify(rt)} v={v} rt={rt} canEdit
      targets={[...v.myPersonal(), ...v.myGroups().flatMap((g) => v.groupAccounts(g.id))]}
      restTargets={v.myPersonal()}
      head={
        <>
          <BackLink to="/home">Accounts</BackLink>
          <section className="acct-head t-router">
            <div>
              <div className="acct-chips"><span className="chip t-router"><Icon name="split" />Router</span><span className="role">Virtual account</span></div>
              <h1>Your router</h1>
              <CopyNo no={rt.no} />
              <div className="muted small">Never holds money. Income is split the moment it arrives.</div>
            </div>
            <Link className="btn primary" to="/deposit" search={{ to: rt.id }}><Icon name="download" /> Simulate a deposit</Link>
          </section>
        </>
      } />
  );
}
