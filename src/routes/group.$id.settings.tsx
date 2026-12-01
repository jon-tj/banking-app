import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Avatar, BackLink, Icon, Missing } from "@/components/bank/ui";
import { ROLES, VIS, VIS_KEYS, fmtTime, isActive, won } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/group/$id/settings")({
  head: () => pageHead("Members & settings", "Members, roles, invitations, accounts, the group number and the change log of an FBD Bank group."),
  component: SettingsPage,
});

function SettingsPage() {
  const { id } = Route.useParams();
  const v = useAuthed();
  const act = useAct();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [newName, setNewName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("contributor");
  const [dissolving, setDissolving] = useState(false);
  if (!v) return null;
  const g = v.group(id);
  const me = v.me;
  if (!g || !v.groupRole(me, g)) return <Missing />;
  const owner = g.owner === me;
  const accts = v.groupAccounts(g.id);
  const rt = v.groupRouter(g.id);
  const pending = g.members.filter((m) => !isActive(m));
  const cantDissolve = v.dissolveBlock(g);
  const dissolve = async () => {
    if ((await act("dissolveGroup", [g.id], `${g.name} was dissolved. Its history is kept.`)) !== null) void navigate({ to: "/home" });
  };
  const name = (uid: string) => v.user(uid)?.name ?? "Someone";
  const log = v.s.log.filter((l) => l.group === g.id).sort((a, b) => b.ts - a.ts);

  const invite = async (ev: FormEvent) => {
    ev.preventDefault();
    if ((await act("invite", [g.id, email, role], `Invitation sent to ${email.trim()}`)) !== null) setEmail("");
  };
  const leave = async () => {
    const mine = v.routerOf(me);
    const stopped = mine ? mine.rules.filter((r) => v.acct(r.to)?.group === g.id).length : 0;
    const ok = await act("leaveGroup", [g.id], `You left ${g.name}` + (stopped ? ". Your router rules for it are now inactive." : ""));
    if (ok !== null) void navigate({ to: "/home" });
  };
  const saveRename = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!renaming) return;
    const n = renaming.name.trim();
    if (n === v.acct(renaming.id)?.name || (await act("renameAccount", [renaming.id, n], `Renamed to ${n}`)) !== null) setRenaming(null);
  };
  const addAccount = async (ev: FormEvent) => {
    ev.preventDefault();
    if ((await act("addGroupAccount", [g.id, newName], `${newName.trim()} added`)) !== null) setNewName("");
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
                  onChange={() => void act("setVisibility", [g.id, k], `Contributions are now ${VIS[k].label.toLowerCase()}`)} />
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
                    onChange={(e) => void act("setRole", [g.id, m.user, e.target.value], `${v.firstName(m.user)} is now a ${e.target.value}`)}>
                    <option value="payer">Payer</option>
                    <option value="contributor">Contributor</option>
                  </select>
                  <button type="button" className="icon-btn" title="Remove" aria-label={`Remove ${name(m.user)}`}
                    onClick={() => void act("removeMember", [g.id, m.user], `${name(m.user)} is no longer a member`)}><Icon name="trash" /></button>
                </>
              )}
            </li>
          ))}
          {owner && pending.map((m) => (
            <li className="pending" key={m.user}>
              <Avatar v={v} uid={m.user} />
              <span className="grow"><strong>{name(m.user)}</strong><span className="muted small">{v.user(m.user)?.email}</span></span>
              <span className={`role ${m.state === "invited" ? "invited" : "declined"}`}>
                {m.state === "invited" ? `Invited as ${m.role} · waiting` : m.state === "left" ? "Left" : m.state === "removed" ? "Removed" : "Declined"}
              </span>
              {m.state === "invited" && (
                <button type="button" className="icon-btn" title="Withdraw invitation" aria-label={`Withdraw the invitation to ${name(m.user)}`}
                  onClick={() => void act("removeMember", [g.id, m.user], `Invitation to ${name(m.user)} withdrawn`)}><Icon name="trash" /></button>
              )}
            </li>
          ))}
        </ul>
        {owner ? (
          <>
            <form className="row invite" onSubmit={(ev) => void invite(ev)}>
              <label className="field grow"><span>Invite by e-mail</span>
                <input type="email" placeholder="name@example.com" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="field"><span>Role</span>
                <select value={role} onChange={(e) => setRole(e.target.value)}><option value="contributor">Contributor</option><option value="payer">Payer</option></select>
              </label>
              <button className="btn primary"><Icon name="plus" /> Invite</button>
            </form>
            <p className="muted small">Invited users see that this group’s contributions are {VIS[g.visibility].label.toLowerCase()}, and join only if they accept. Someone who declined, left or was removed can be invited again.</p>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => void leave()}><Icon name="out" /> Leave group</button>
        )}
      </section>

      <section className="card">
        <div className="side-head"><h3>Accounts</h3><span className="muted small">Each account is a budget. Payments are made from a specific account.</span></div>
        <ul className="ppl big">
          {accts.map((a) => {
            const why = v.closeBlock(a);
            return (
              <li key={a.id}>
                <span className="type-ic"><Icon name="funnel" /></span>
                {renaming?.id === a.id ? (
                  <form className="rename grow" style={{ flexDirection: "row" }} onSubmit={(ev) => void saveRename(ev)}>
                    <input autoFocus aria-label="New name for this account" value={renaming.name} onChange={(e) => setRenaming({ id: a.id, name: e.target.value })} />
                    <button className="btn primary">Save</button>
                    <button type="button" className="btn" onClick={() => setRenaming(null)}>Cancel</button>
                  </form>
                ) : (
                  <>
                    <span className="grow"><strong>{a.name}</strong><span className="muted small">{a.no}{rt ? " · " + (v.ruleText(rt, a.id) || "no rule") : ""}</span></span>
                    <strong className="num">{won(v.balance(a.id))}</strong>
                    {owner && <button type="button" className="icon-btn" title="Rename" aria-label={`Rename ${a.name}`} onClick={() => setRenaming({ id: a.id, name: a.name })}><Icon name="pen" /></button>}
                    {owner && (
                      <button type="button" className="icon-btn" aria-label={`Close ${a.name}`} disabled={!!why} title={why || "Close account"}
                        onClick={() => void act("closeAccount", [a.id], "Account closed")}>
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
          <form className="row" onSubmit={(ev) => void addAccount(ev)}>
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
            <Link className="btn" to="/group/$id/router" params={{ id: g.id }}>{owner ? "Edit split rules" : "View split rules"}</Link>
          </>
        ) : (
          <>
            <p className="muted">Members pay straight into {accts.length === 1 ? "the account" : "one of the accounts"}. A group number splits each payment between the accounts automatically.</p>
            {owner && (
              <button type="button" className="btn" onClick={() => {
                void act("createGroupRouter", [g.id]).then((ok) => { if (ok !== null) void navigate({ to: "/group/$id/router", params: { id: g.id } }); });
              }}><Icon name="plus" /> Create a group number</button>
            )}
          </>
        )}
      </section>

      {owner && (
        <section className="card">
          <div className="side-head"><h3>Dissolve group</h3><span className="muted small">Closes every account. The history is kept.</span></div>
          <p className="muted small">{cantDissolve || "Every account holds ₩0, so this group can be dissolved. This cannot be undone."}</p>
          {dissolving ? (
            <div className="row">
              <button type="button" className="btn primary" onClick={() => void dissolve()}>Yes, dissolve {g.name}</button>
              <button type="button" className="btn" onClick={() => setDissolving(false)}>Cancel</button>
            </div>
          ) : (
            <button type="button" className="btn" disabled={!!cantDissolve} onClick={() => setDissolving(true)}><Icon name="trash" /> Dissolve group</button>
          )}
        </section>
      )}

      <section className="card">
        <div className="side-head"><h3>Change log</h3><span className="muted small">Every change, with who made it and when</span></div>
        {log.length ? (
          <ul className="steps">
            {log.map((l, i) => <li key={i}><strong>{name(l.actor)}</strong> · {l.text} <span className="muted small">{fmtTime(l.ts)}</span></li>)}
          </ul>
        ) : <div className="empty-sm">No changes recorded yet.</div>}
      </section>
    </div>
  );
}
