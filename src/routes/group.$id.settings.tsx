import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Avatar, BackLink, Icon, Missing } from "@/components/bank/ui";
import { ROLES, VIS, VIS_KEYS, isActive, makeNo, newId, won, type Bank, type MemberRole } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, update, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/group/$id/settings")({
  head: () => pageHead("Members & settings", "Members, roles, invitations, accounts and the group number of an FBD Bank group."),
  component: SettingsPage,
});

function SettingsPage() {
  const { id } = Route.useParams();
  const v = useAuthed();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [newName, setNewName] = useState("");
  if (!v) return null;
  const g = v.group(id);
  const me = v.me;
  if (!g || !v.groupRole(me, g)) return <Missing />;
  const owner = g.owner === me;
  const accts = v.groupAccounts(g.id);
  const rt = v.groupRouter(g.id);
  const candidates = v.s.users.filter((u) => !v.groupRole(u.id, g) && !g.members.some((m) => m.user === u.id && m.state === "invited"));
  const pending = g.members.filter((m) => !isActive(m));
  const name = (uid: string) => v.user(uid)?.name ?? "Someone";
  // Only the group's own number keeps an account open; members' rules for it become inactive.
  const usedByRouter = (aid: string) => !!rt && (rt.rest === aid || rt.rules.some((x) => x.to === aid));
  const inGroup = (fn: (grp: Bank["groups"][number], s: Bank) => void) =>
    update((s) => { const grp = s.groups.find((x) => x.id === g.id); if (grp) fn(grp, s); });

  const remove = (uid: string) => {
    const m = g.members.find((x) => x.user === uid);
    inGroup((grp) => { grp.members = grp.members.filter((x) => x.user !== uid); });
    toast(m?.state === "invited" ? `Invitation to ${name(uid)} withdrawn` : `${name(uid)} is no longer a member`);
  };
  const invite = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const uid = String(f.get("user"));
    const role = String(f.get("role")) === "payer" ? "payer" : "contributor";
    inGroup((grp) => {
      grp.members = grp.members.filter((m) => m.user !== uid); // replaces a declined invitation
      grp.members.push({ user: uid, role, state: "invited", invited: Date.now() });
    });
    toast(`Invitation sent to ${name(uid)}`);
  };
  const leave = () => {
    const mine = v.routerOf(me);
    const stopped = mine ? mine.rules.filter((r) => v.acct(r.to)?.group === g.id).length : 0;
    inGroup((grp) => { grp.members = grp.members.filter((m) => m.user !== me); });
    toast(`You left ${g.name}` + (stopped ? ". Your router rules for it are now inactive." : ""));
    void navigate({ to: "/home" });
  };
  const saveRename = (ev: FormEvent) => {
    ev.preventDefault();
    if (!renaming) return;
    const n = renaming.name.trim();
    const a = v.acct(renaming.id);
    setRenaming(null);
    if (!n || !a || n === a.name) return;
    update((s) => { const x = s.accounts.find((y) => y.id === a.id); if (x) x.name = n; });
    toast(`Renamed to ${n}`);
  };
  const addAccount = (ev: FormEvent) => {
    ev.preventDefault();
    const n = newName.trim();
    if (!n) return toast("Enter a name for the account.", "error");
    update((s) => { s.accounts.push({ id: newId("a"), type: "owt", group: g.id, name: n, no: makeNo("owt"), created: Date.now() }); });
    setNewName("");
    toast(`${n} added`);
  };

  return (
    <div className="narrow wide">
      <BackLink to="/group/$id" id={g.id}>{g.name}</BackLink>
      <h1 className="page-title">{owner ? "Members & settings" : "Members"}</h1>

      <section className="card">
        <h3>Who sees contributions</h3>
        {owner ? (
          <div className="vis-pick">
            {VIS_KEYS.map((k) => (
              <label key={k} className={`vis ${g.visibility === k ? "on" : ""}`}>
                <input type="radio" name="vis" value={k} checked={g.visibility === k}
                  onChange={() => { inGroup((grp) => { grp.visibility = k; }); toast(`Contributions are now ${VIS[k].label.toLowerCase()}`); }} />
                <span className="vis-top"><Icon name={VIS[k].icon} /> <strong>{VIS[k].label}</strong></span>
                <span className="muted small">{VIS[k].text}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="note"><Icon name={VIS[g.visibility].icon} /> <span><strong>{VIS[g.visibility].label}.</strong> {VIS[g.visibility].text}</span></p>
        )}
      </section>

      <section className="card">
        <div className="side-head"><h3>Members</h3><span className="muted small">Payers can pay from the group. Contributors can only send money in.</span></div>
        <ul className="ppl big">
          {v.members(g).map((m) => (
            <li key={m.user}>
              <Avatar v={v} uid={m.user} />
              <span className="grow"><strong>{name(m.user)}{m.user === me && <span className="muted"> (you)</span>}</strong><span className="muted small">{v.user(m.user)?.email}</span></span>
              {m.role === "owner" || !owner ? (
                <span className="role">{ROLES[m.role]}</span>
              ) : (
                <>
                  <select className="mini-select" aria-label={`Role of ${name(m.user)}`} value={m.role}
                    onChange={(e) => {
                      const role: MemberRole = e.target.value === "payer" ? "payer" : "contributor";
                      inGroup((grp) => { const x = grp.members.find((y) => y.user === m.user); if (x) x.role = role; });
                      toast(`${v.firstName(m.user)} is now a ${role}`);
                    }}>
                    <option value="payer">Payer</option>
                    <option value="contributor">Contributor</option>
                  </select>
                  <button type="button" className="icon-btn" title="Remove" aria-label={`Remove ${name(m.user)}`} onClick={() => remove(m.user)}><Icon name="trash" /></button>
                </>
              )}
            </li>
          ))}
          {owner && pending.map((m) => (
            <li className="pending" key={m.user}>
              <Avatar v={v} uid={m.user} />
              <span className="grow"><strong>{name(m.user)}</strong><span className="muted small">{v.user(m.user)?.email}</span></span>
              <span className={`role ${m.state ?? ""}`}>{m.state === "invited" ? `Invited as ${m.role} · waiting` : "Declined"}</span>
              <button type="button" className="icon-btn" title={m.state === "invited" ? "Withdraw invitation" : "Remove"} onClick={() => remove(m.user)}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
        {owner ? (
          candidates.length ? (
            <>
              <form className="row invite" onSubmit={invite}>
                <label className="field grow"><span>Invite</span>
                  <select name="user">{candidates.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}</select>
                </label>
                <label className="field"><span>Role</span>
                  <select name="role"><option value="contributor">Contributor</option><option value="payer">Payer</option></select>
                </label>
                <button className="btn primary"><Icon name="plus" /> Invite</button>
              </form>
              <p className="muted small">Invited users see that this group’s contributions are {VIS[g.visibility].label.toLowerCase()}, and join only if they accept.</p>
            </>
          ) : <p className="muted">Everyone in the demo is already a member or invited.</p>
        ) : (
          <button type="button" className="btn" onClick={leave}><Icon name="out" /> Leave group</button>
        )}
      </section>

      <section className="card">
        <div className="side-head"><h3>Accounts</h3><span className="muted small">Each account is a budget. Payments are made from a specific account.</span></div>
        <ul className="ppl big">
          {accts.map((a) => {
            const bal = v.balance(a.id);
            return (
              <li key={a.id}>
                <span className="type-ic"><Icon name="funnel" /></span>
                {renaming?.id === a.id ? (
                  <form className="rename grow" style={{ flexDirection: "row" }} onSubmit={saveRename}>
                    <input autoFocus aria-label="New name for this account" value={renaming.name} onChange={(e) => setRenaming({ id: a.id, name: e.target.value })} />
                    <button className="btn primary">Save</button>
                    <button type="button" className="btn" onClick={() => setRenaming(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <span className="grow"><strong>{a.name}</strong><span className="muted small">{a.no}{rt ? " · " + (v.ruleText(rt, a.id) || "no rule") : ""}</span></span>
                    <strong className="num">{won(bal)}</strong>
                    {owner && <button type="button" className="icon-btn" title="Rename" aria-label={`Rename ${a.name}`} onClick={() => setRenaming({ id: a.id, name: a.name })}><Icon name="pen" /></button>}
                    {owner && accts.length > 1 && (
                      <button type="button" className="icon-btn" aria-label={`Close ${a.name}`} disabled={!!bal || usedByRouter(a.id)}
                        title={bal ? "Only empty accounts can be closed" : usedByRouter(a.id) ? "Change the group number’s rules for this account first" : "Close account"}
                        onClick={() => { update((s) => { const x = s.accounts.find((y) => y.id === a.id); if (x) x.closed = true; }); toast("Account closed"); }}>
                        <Icon name="trash" />
                      </button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {owner && (
          <form className="row" onSubmit={addAccount}>
            <label className="field grow"><span>New account</span><input placeholder="e.g. Snacks" autoComplete="off" value={newName} onChange={(e) => setNewName(e.target.value)} /></label>
            <button className="btn"><Icon name="plus" /> Add account</button>
          </form>
        )}
      </section>

      <section className="card">
        <div className="side-head"><h3><Icon name="split" /> Group number</h3></div>
        {rt ? (
          <>
            <p><strong className="mono">{rt.no}</strong> <span className="muted small">— members pay here, and the amount is split:</span></p>
            <ul className="hr-rules light">
              {rt.rules.map((r, i) => <li key={i}>{r.mode === "pct" ? r.value + "%" : won(r.value)} → {v.acct(r.to)?.name}</li>)}
              <li>Rest → {v.acct(rt.rest)?.name}</li>
            </ul>
            {owner && <Link className="btn" to="/group/$id/router" params={{ id: g.id }}>Edit split rules</Link>}
          </>
        ) : (
          <>
            <p className="muted">Members pay straight into {accts.length === 1 ? "the account" : "one of the accounts"}. A group number splits each payment between the accounts automatically.</p>
            {owner && accts[0] && (
              <button type="button" className="btn" onClick={() => {
                const rest = accts[0]?.id ?? "";
                update((s) => { s.routers.push({ id: "rt-" + g.id, group: g.id, no: makeNo("router"), rest, rules: [] }); });
                void navigate({ to: "/group/$id/router", params: { id: g.id } });
              }}><Icon name="plus" /> Create a group number</button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
