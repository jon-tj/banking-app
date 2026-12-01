import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Avatar, Icon, TemplateChip, TypeChip, VisChip } from "@/components/bank/ui";
import { ROLES, VIS, won, type Account, type Group, type View } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/home")({
  head: () => pageHead("Accounts", "Your personal accounts, your groups, your router and your invitations at FBD Bank."),
  component: Home,
});

function AccountCard({ v, a }: { v: View; a: Account }) {
  const fed = v.fedBy(a.id);
  return (
    <Link className={`acard t-${a.type}`} to="/account/$id" params={{ id: a.id }}>
      <div className="acard-top"><TypeChip a={a} /><span className="role">Owner</span></div>
      <div className="acard-name">{a.name}</div>
      <div className="acard-no">{a.no}</div>
      <div className="acard-bal">{won(v.balance(a.id))}</div>
      <div className="acard-foot">{fed ? <span className="muted small"><Icon name="split" /> {fed}</span> : <span />}</div>
    </Link>
  );
}

function GroupCard({ v, g }: { v: View; g: Group }) {
  const ppl = v.members(g).map((m) => m.user);
  const accts = v.groupAccounts(g.id);
  const ids = new Set(accts.map((a) => a.id));
  const role = v.groupRole(v.me, g);
  return (
    <Link className="acard t-owt" to="/group/$id" params={{ id: g.id }}>
      <div className="acard-top"><TemplateChip g={g} /><span className="role">{role ? ROLES[role] : ""}</span></div>
      <div className="acard-name">{g.name}</div>
      <div className="acard-no">{accts.length === 1 ? accts[0]?.no : `${accts.length} accounts`} · {VIS[g.visibility].label}</div>
      <div className="acard-bal">{won(v.groupBalance(g.id))}</div>
      <div className="acard-foot">
        <span className="stack">
          {ppl.slice(0, 5).map((u) => <Avatar key={u} v={v} uid={u} size="sm" />)}
          {ppl.length > 5 && <span className="avatar sm more">+{ppl.length - 5}</span>}
        </span>
        <span className="inflow" title="Received in the last 30 days">+{won(v.inflow30(ids))} <span className="muted">/ 30d</span></span>
      </div>
    </Link>
  );
}

// An invitation, with the rule it offers (Couple partner) and the choice to add it on accepting.
function InviteCard({ v, g, onAnswer }: { v: View; g: Group; onAnswer: (accept: boolean, withRule: boolean) => void }) {
  const [withRule, setWithRule] = useState(false);
  const m = g.members.find((x) => x.user === v.me);
  const offer = m?.offerMode && m.offerValue ? (m.offerMode === "pct" ? `${m.offerValue}%` : won(m.offerValue)) : "";
  return (
    <div className="card invite-card">
      <div className="acct-chips"><TemplateChip g={g} /><VisChip g={g} /></div>
      <h3>{g.name}</h3>
      <p className="muted">
        {v.user(g.owner)?.name} invites you as a <strong>{m?.role}</strong>:{" "}
        {m?.role === "payer" ? "you can send money in and pay from the group" : "you can send money in and see the group’s balance and payments"}.
      </p>
      <p className="note"><Icon name={VIS[g.visibility].icon} /><span><strong>{VIS[g.visibility].label}:</strong> {VIS[g.visibility].text}</span></p>
      {offer && (
        <>
          <p className="note"><Icon name="split" /><span><strong>Offered rule:</strong> {offer} of every income you receive → {g.name}, through your own router.</span></p>
          <label className="switch">
            <input type="checkbox" checked={withRule} onChange={(e) => setWithRule(e.target.checked)} /><span /> Also add this rule to my router
          </label>
        </>
      )}
      <div className="row end">
        <button type="button" className="btn" onClick={() => onAnswer(false, false)}>Decline</button>
        <button type="button" className="btn primary" onClick={() => onAnswer(true, withRule)}><Icon name="check" /> Accept and join</button>
      </div>
    </div>
  );
}

function Home() {
  const v = useAuthed();
  const navigate = useNavigate();
  const act = useAct();
  const isAdmin = !!v?.isAdmin(v.me);
  useEffect(() => {
    if (isAdmin) void navigate({ to: "/admin", replace: true });
  }, [isAdmin, navigate]);
  if (!v || isAdmin) return null;
  const me = v.me;
  const asked = v.s.consents.filter((c) => c.state === "pending").length;
  const personal = v.myPersonal();
  const groups = v.myGroups();
  const invites = v.invitationsFor(me);
  const total = personal.reduce((s, a) => s + v.balance(a.id), 0);
  const rt = v.routerOf(me);
  const hour = new Date().getHours();

  const answer = async (g: Group, accept: boolean, withRule: boolean) => {
    const ok = await act("answerInvite", [g.id, accept, withRule],
      !accept ? `Invitation to ${g.name} declined` : withRule ? `You joined ${g.name} and the rule was added to your router` : `You joined ${g.name}`);
    if (ok !== null && accept) void navigate({ to: "/group/$id", params: { id: g.id } });
  };

  return (
    <>
      <section className="hero">
        <div className="hero-main">
          <span className="hero-hi">Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, {v.firstName(me)}</span>
          <div className="hero-label">Total in your personal accounts</div>
          <div className="hero-total">{won(total)}</div>
          <div className="quick">
            <Link className="qbtn" to="/deposit"><Icon name="download" /><span>Deposit</span></Link>
            <Link className="qbtn" to="/transfer"><Icon name="arrows" /><span>Transfer</span></Link>
            <Link className="qbtn" to="/pay"><Icon name="send" /><span>Pay</span></Link>
            <Link className="qbtn" to="/setup"><Icon name="users" /><span>New group</span></Link>
          </div>
        </div>
        <Link className="hero-router" to="/router">
          {rt ? (
            <>
              <div className="hr-top"><Icon name="split" /> Router <span className="pill">Virtual</span></div>
              <div className="hr-no">{rt.no}</div>
              <div className="hr-desc">Give this number to your employer. Every income is split automatically:</div>
              <ul className="hr-rules">
                {rt.rules.map((r, i) => <li key={i}>{r.mode === "pct" ? r.value + "%" : won(r.value)} → {v.label(r.to)}</li>)}
                <li>Rest → {v.label(rt.rest)}</li>
              </ul>
            </>
          ) : (
            <>
              <div className="hr-top"><Icon name="split" /> Router</div>
              <div className="hr-desc">Get a virtual account number that splits every income between your accounts and your groups.</div>
              <span className="hr-cta">Set up router <Icon name="chevron" /></span>
            </>
          )}
        </Link>
      </section>

      {asked > 0 && (
        <p className="note">
          <Icon name="shield" />
          <span>
            An administrator asks for your consent to see your personal details ({asked} request{asked === 1 ? "" : "s"}).{" "}
            <Link to="/reports">Review under Reports &amp; consent</Link>
          </span>
        </p>
      )}

      {invites.length > 0 && (
        <section className="sect">
          <div className="sect-head"><h2>Invitations</h2><span className="muted small">You join a group only if you accept.</span></div>
          <div className="invites">
            {invites.map((g) => <InviteCard key={g.id} v={v} g={g} onAnswer={(accept, withRule) => void answer(g, accept, withRule)} />)}
          </div>
        </section>
      )}

      {!personal.length && !groups.length && (
        <div className="empty">
          <Icon name="card" className="big" />
          <h2>Open your first account</h2>
          <p className="muted">Start with a spending account. Then set up a group to share money with your partner, club or church.</p>
          <Link className="btn primary" to="/new"><Icon name="plus" /> New account</Link>
        </div>
      )}

      {personal.length > 0 && (
        <section className="sect">
          <div className="sect-head"><h2>Your accounts</h2><Link className="small" to="/new"><Icon name="plus" /> New account</Link></div>
          <div className="grid">{personal.map((a) => <AccountCard key={a.id} v={v} a={a} />)}</div>
        </section>
      )}

      <section className="sect">
        <div className="sect-head"><h2>Groups</h2><span className="muted small">Money flows in from members and leaves only as payments.</span></div>
        <div className="grid">
          {groups.map((g) => <GroupCard key={g.id} v={v} g={g} />)}
          <Link className="acard add" to="/setup">
            <Icon name="plus" /><strong>Set up a group</strong><span className="muted small">Couple, club, church or custom</span>
          </Link>
        </div>
      </section>
    </>
  );
}
