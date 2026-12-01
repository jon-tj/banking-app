import { Link, createFileRoute } from "@tanstack/react-router";

import { GroupHead } from "@/components/bank/GroupHead";
import { Breakdown, GroupGraph } from "@/components/bank/graph";
import { Actions, ActivityCard, Avatar, BackLink, Icon, Missing, TypeChip } from "@/components/bank/ui";
import { ROLES, VIS, won, type Period, type Settings } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { update, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/group/$id/")({
  validateSearch: strSearch("acct"),
  head: () => pageHead("Group", "Who fills this group, its accounts, payments and members at FBD Bank."),
  component: GroupPage,
});

function GroupPage() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const v = useAuthed();
  if (!v) return null;
  const g = v.group(id);
  const me = v.me;
  if (!g || !v.groupRole(me, g)) return <Missing />;
  const accts = v.groupAccounts(g.id);
  const first = accts[0];
  if (!first) return <Missing />;
  const rt = v.groupRouter(g.id);
  const sel = accts.find((a) => a.id === search.acct);
  const payer = v.isPayer(me, g);
  const restricted = !v.seesAll(me, g);
  const st = v.s.settings;
  const set = (patch: Partial<Settings>) => update((s) => { Object.assign(s.settings, patch); });
  const payFrom = sel || first;
  const ids = new Set(sel ? [sel.id] : [...accts.map((a) => a.id), ...(rt ? [rt.id] : [])]);
  const period = (p: Period, text: string) => (
    <button type="button" className={st.period === p ? "on" : ""} onClick={() => set({ period: p })}>{text}</button>
  );
  const collapse = (c: boolean, text: string) => (
    <button type="button" className={st.collapse === c ? "on" : ""} onClick={() => set({ collapse: c })}>{text}</button>
  );

  return (
    <>
      <GroupHead v={v} g={g} back={<BackLink to="/home">Accounts</BackLink>} />
      <Actions list={[
        { ic: "arrows", text: "Contribute", primary: true, link: (c, k) => <Link className={c} to="/transfer" search={{ to: sel ? sel.id : rt ? rt.id : first.id }}>{k}</Link> },
        { ic: "send", text: "Pay", allowed: payer, why: v.payBlock(me, payFrom), link: (c, k) => <Link className={c} to="/pay" search={{ from: payFrom.id }}>{k}</Link> },
        { ic: "sliders", text: g.owner === me ? "Members & settings" : "Members", link: (c, k) => <Link className={c} to="/group/$id/settings" params={{ id: g.id }}>{k}</Link> },
      ]} />
      <p className="note">
        <Icon name="funnel" />
        <span>
          Money can only flow into this group, by transfer from a member’s spending account or a router. It leaves only as
          payments by the owner and payers. <strong>{VIS[g.visibility].label}:</strong> {VIS[g.visibility].text}
        </span>
      </p>

      {accts.length > 1 && (
        <section className="sect first">
          <div className="sect-head"><h2>Accounts</h2><span className="muted small">{rt ? "Payments to the group number are split by these rules." : ""}</span></div>
          <div className="grid">
            {accts.map((a) => {
              const on = sel?.id === a.id;
              return (
                <Link key={a.id} className={`acard t-owt ${on ? "sel" : ""}`} to="/group/$id" params={{ id: g.id }} search={on ? {} : { acct: a.id }} resetScroll={false}>
                  <div className="acard-top"><TypeChip a={a} />{rt && <span className="role">{v.ruleText(rt, a.id) || "No rule"}</span>}</div>
                  <div className="acard-name">{a.name}</div>
                  <div className="acard-no">{a.no}</div>
                  <div className="acard-bal">{won(v.balance(a.id))}</div>
                  <div className="acard-foot"><span className="muted small">{on ? "Showing this account · click to show all" : "Show activity"}</span></div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="card graph-card">
        <div className="graph-head">
          <div>
            <h3>Who fills this group</h3>
            <span className="muted small">
              {restricted ? "Giving is private in this group: you see your own contributions and the total." : "Line width shows how much each member has put in."}
            </span>
          </div>
          <div className="controls">
            {!restricted && <div className="seg" role="group" aria-label="Members">{collapse(false, "Each member")}{collapse(true, "You vs. others")}</div>}
            <div className="seg" role="group" aria-label="Period">{period("30", "30 days")}{period("90", "90 days")}{period("all", "All time")}</div>
            <label className="switch">
              <input type="checkbox" checked={st.showOut} onChange={(e) => set({ showOut: e.target.checked })} /><span /> Payments out
            </label>
          </div>
        </div>
        <div className="graph-wrap"><GroupGraph v={v} g={g} period={st.period} collapse={restricted || st.collapse} showOut={st.showOut} /></div>
        <Breakdown v={v} g={g} period={st.period} restricted={restricted} />
      </section>

      <div className="two-col">
        <ActivityCard key={sel?.id ?? "all"} v={v} ids={ids} hideOthers={restricted}
          note={sel ? `${sel.name} only` : restricted ? "Other members’ names are hidden" : "Every entry shows who acted"} />
        <aside className="card side">
          <div className="side-head"><h3>Members</h3><span className="muted small">{v.members(g).length}</span></div>
          <ul className="ppl">
            {v.members(g).map((m) => (
              <li key={m.user}>
                <Avatar v={v} uid={m.user} />
                <span><strong>{v.user(m.user)?.name}{m.user === me && <span className="muted"> (you)</span>}</strong><span className="muted small">{ROLES[m.role]}</span></span>
              </li>
            ))}
          </ul>
          <Link className="btn block" to="/group/$id/settings" params={{ id: g.id }}><Icon name="sliders" /> {g.owner === me ? "Members & settings" : "View members"}</Link>
        </aside>
      </div>
    </>
  );
}
