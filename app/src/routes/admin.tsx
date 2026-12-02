import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { FlagChip, Icon, Missing } from "@/components/bank/ui";
import { fmtTime, won, type Flag, type FlagOutcome, type Tx, type View } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, useAct, useAuthed, useSession } from "@/lib/bank/store";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration", "Investigate transactions and flags at FBD Bank, with clients’ personal details masked."),
  component: AdminPage,
});

// Names and e-mail addresses arrive masked from the server.
const who = (v: View, uid: string | undefined) => {
  const u = v.user(uid);
  return u ? `${u.name} (${u.email})` : "—";
};
const side = (v: View, id: string | undefined) => {
  const x = v.target(id);
  if (!x) return "—";
  const g = x.group ? v.group(x.group) : undefined;
  return `${x.no}${g ? ` · group ${g.name}` : x.owner ? ` · ${v.user(x.owner)?.name ?? ""}` : ""}`;
};

// A row of the search, with the administrator's own way to open a flag on it (AC-12.7).
function TxLine({ v, t }: { v: View; t: Tx }) {
  const act = useAct();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const flag = v.flagOf(t.id);
  const mayFlag = !flag || flag.state === "resolved";
  return (
    <>
    <tr>
      <td className="nowrap">{fmtTime(t.ts)}</td>
      <td>{t.type}</td>
      <td className="num strong">{won(t.amount)}</td>
      <td>{who(v, t.actor)}</td>
      <td>{t.type === "deposit" ? (t.payer ?? "—") : side(v, t.from)}</td>
      <td>{t.type === "payment" ? `${t.payee ?? ""}${t.ref ? ` · ${t.ref}` : ""}` : side(v, t.to)}</td>
      <td className="nowrap">
        {flag && <FlagChip f={flag} />}
        {mayFlag && <button type="button" className="btn" aria-label={`Flag the ${t.type} of ${won(t.amount)}`} onClick={() => setOpen((o) => !o)}><Icon name="flag" /> Flag</button>}
      </td>
    </tr>
    {open && mayFlag && (
      <tr>
        <td colSpan={7}>
          <form className="rename"
            onSubmit={(ev) => {
              ev.preventDefault();
              void act("flagTx", [t.id, reason], "Flag opened. You are recorded as its reporter.").then((ok) => { if (ok !== null) { setOpen(false); setReason(""); } });
            }}>
            <input autoFocus aria-label="Why do you flag this transaction?" placeholder="Why do you flag this transaction?" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            <button className="btn primary">Open flag</button>
          </form>
        </td>
      </tr>
    )}
    </>
  );
}

function FlagPanel({ v, f }: { v: View; f: Flag }) {
  const act = useAct();
  const session = useSession();
  const [note, setNote] = useState("");
  const [why, setWhy] = useState("");
  const [shown, setShown] = useState<Record<string, { name: string; email: string }>>({});
  const t = v.txById(f.tx);
  const move = async (to: "review" | FlagOutcome) => {
    if ((await act("moveFlag", [f.id, to, note], "Flag updated")) !== null) setNote("");
  };
  const reveal = async (subject: string) => {
    const r = await session.details(f.id, subject);
    if (r.error) return toast(r.error, "error");
    setShown((s) => ({ ...s, [subject]: { name: r.name, email: r.email } }));
  };
  return (
    <div className="flag-card" style={{ padding: "14px 0", borderTop: "1px solid var(--line)" }}>
      <div className="side-head" style={{ margin: 0 }}>
        <strong>{t ? `${t.type} of ${won(t.amount)} on ${fmtTime(t.ts)}` : "Transaction"}</strong>
        <FlagChip f={f} />
      </div>
      {t && <p className="muted small">From {t.type === "deposit" ? (t.payer ?? "—") : side(v, t.from)} to {t.type === "payment" ? (t.payee ?? "—") : side(v, t.to)}</p>}
      <ul className="steps">
        {f.history.map((h, i) => (
          <li key={i}><strong>{h.state === "open" ? "Open" : h.state === "review" ? "Under review" : `Resolved · ${h.outcome ?? ""}`}</strong> <span className="muted small">{fmtTime(h.ts)} · {who(v, h.by)}</span><br />{h.note}</li>
        ))}
      </ul>
      <div>
        <span className="muted small">Clients involved</span>
        <ul className="ppl" style={{ marginTop: 6 }}>
          {v.flagSubjects(f).map((uid) => {
            const mine = v.s.consents.filter((c) => c.flag === f.id && c.subject === uid && c.admin === v.me);
            const last = mine[mine.length - 1];
            const valid = v.consentValid(v.me, f.id, uid);
            const seen = shown[uid];
            return (
              <li key={uid} style={{ flexWrap: "wrap" }}>
                <span className="grow">
                  <strong>{seen && valid ? `${seen.name} (${seen.email})` : who(v, uid)}</strong>
                  <span className="muted small">
                    {uid === f.reporter ? "Reporter" : "Acting user of the transaction"} ·{" "}
                    {valid ? `consent granted until ${fmtTime(last?.expiresAt ?? 0)}` : last?.state === "pending" ? "consent requested, waiting" : last ? `consent ${last.state === "granted" ? "expired" : last.state}` : "details masked"}
                  </span>
                </span>
                {valid ? (
                  <button type="button" className="btn" onClick={() => void reveal(uid)}>Show details</button>
                ) : last?.state === "pending" || f.state !== "review" ? null : (
                  <button type="button" className="btn"
                    onClick={() => void act("requestConsent", [f.id, uid, why], "Consent requested").then((ok) => { if (ok !== null) setWhy(""); })}>Request consent</button>
                )}
              </li>
            );
          })}
        </ul>
        {!v.flagSubjects(f).length && <p className="muted small">No client is involved besides the account holders.</p>}
        {f.state === "review" ? (
          <label className="field" style={{ marginTop: 8 }}><span>Reason for a consent request <span className="muted">(the client reads it)</span></span>
            <input maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Why you need to see the client’s details" />
          </label>
        ) : f.state === "open" ? <p className="muted small">Consent can be requested once the flag is under review.</p> : null}
      </div>
      {f.state !== "resolved" && (
        <>
          <label className="field"><span>Note for this step</span><textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="row">
            {f.state === "open" && <button type="button" className="btn primary" onClick={() => void move("review")}>Start review</button>}
            {f.state === "review" && (
              <>
                <button type="button" className="btn primary" onClick={() => void move("confirmed")}>Resolve: confirmed</button>
                <button type="button" className="btn" onClick={() => void move("rejected")}>Resolve: rejected</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function AdminPage() {
  const v = useAuthed();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [user, setUser] = useState("");
  const [all, setAll] = useState(false);
  if (!v) return null;
  if (!v.isAdmin(v.me)) return <Missing />;

  const fromTs = from ? new Date(from + "T00:00:00").getTime() : undefined;
  const toTs = to ? new Date(to + "T23:59:59.999").getTime() : undefined;
  const results = v.adminSearch({ from: fromTs, to: toTs, user: user || undefined });
  const flags = v.s.flags.slice().sort((a, b) => Number(a.state === "resolved") - Number(b.state === "resolved") || b.ts - a.ts);
  const open = flags.filter((f) => f.state !== "resolved").length;
  const access = v.s.access.slice().sort((a, b) => b.ts - a.ts);
  const clients = v.s.users.filter((u) => !u.admin);

  return (
    <>
      <div className="pagehead">
        <h1 className="page-title">Administration</h1>
        <p className="muted">Clients’ names and e-mail addresses are masked. They are shown only under a consent the client granted, for one flag, for 72 hours.</p>
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="side-head"><h3><Icon name="flag" /> Flags</h3><span className="muted small">{open} open</span></div>
        {flags.length ? flags.map((f) => <FlagPanel key={f.id} v={v} f={f} />) : <div className="empty-sm">No transaction has been flagged.</div>}
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="side-head"><h3>Search transactions</h3><span className="muted small">{results.length} found</span></div>
        <div className="row" style={{ marginBottom: 12 }}>
          <label className="field"><span>From</span><input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setAll(false); }} /></label>
          <label className="field"><span>To</span><input type="date" value={to} onChange={(e) => { setTo(e.target.value); setAll(false); }} /></label>
          <label className="field grow"><span>User</span>
            <select value={user} onChange={(e) => { setUser(e.target.value); setAll(false); }}>
              <option value="">Any user</option>
              {clients.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
            </select>
          </label>
        </div>
        <div className="scroll-x">
          <table className="admin-table">
            <thead><tr><th>Time</th><th>Type</th><th className="num">Amount</th><th>Acting user</th><th>From</th><th>To</th><th>Flag</th></tr></thead>
            <tbody>{(all ? results : results.slice(0, 50)).map((t) => <TxLine key={t.id} v={v} t={t} />)}</tbody>
          </table>
        </div>
        {!results.length && <div className="empty-sm">No transactions match.</div>}
        {!all && results.length > 50 && <button type="button" className="btn block" onClick={() => setAll(true)}>Show all {results.length} transactions</button>}
      </section>

      <section className="card">
        <div className="side-head"><h3>Access log</h3><span className="muted small">Every display of unmasked details</span></div>
        {access.length ? (
          <ul className="steps">{access.map((a, i) => <li key={i}>{who(v, a.admin)} viewed the details of {who(v, a.subject)} <span className="muted small">{fmtTime(a.ts)}</span></li>)}</ul>
        ) : <div className="empty-sm">No unmasked details have been shown.</div>}
      </section>
    </>
  );
}
