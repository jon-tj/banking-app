import { createFileRoute } from "@tanstack/react-router";

import { BackLink, FlagChip, Icon } from "@/components/bank/ui";
import { FLAG_LABEL, fmtTime, won } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/reports")({
  head: () => pageHead("Reports & consent", "Follow the transactions you flagged as unauthorised, and decide who may see your personal details."),
  component: ReportsPage,
});

function ReportsPage() {
  const v = useAuthed();
  const act = useAct();
  if (!v) return null;
  const now = Date.now();
  const flags = v.s.flags.filter((f) => f.reporter === v.me).sort((a, b) => b.ts - a.ts);
  const consents = v.s.consents.slice().sort((a, b) => b.ts - a.ts);
  const access = v.s.access.slice().sort((a, b) => b.ts - a.ts);

  return (
    <div className="narrow wide">
      <BackLink to="/home">Accounts</BackLink>
      <h1 className="page-title">Reports &amp; consent</h1>
      <p className="muted">Flag a transaction from the activity list of your account, or of a group you belong to, using the flag button next to it.</p>

      <section className="card">
        <div className="side-head"><h3><Icon name="flag" /> Transactions you flagged</h3><span className="muted small">{flags.length}</span></div>
        {flags.length ? flags.map((f) => {
          const t = v.txById(f.tx);
          return (
            <div key={f.id} className="flag-card" style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}>
              <div className="side-head" style={{ margin: 0 }}>
                <strong>{t ? `${t.payee ?? t.payer ?? v.label(t.to)} · ${won(t.amount)}` : "Transaction"}</strong>
                <FlagChip f={f} />
              </div>
              <p className="muted small">{t ? `${t.type} on ${fmtTime(t.ts)}` : ""} · flagged {fmtTime(f.ts)}</p>
              <ul className="steps">
                {f.history.map((h, i) => (
                  <li key={i}>
                    <strong>{FLAG_LABEL[h.state]}{h.outcome ? ` · ${h.outcome}` : ""}</strong> <span className="muted small">{fmtTime(h.ts)} · {h.by === v.me ? "you" : "administrator"}</span>
                    <br />{h.note}
                  </li>
                ))}
              </ul>
            </div>
          );
        }) : <div className="empty-sm">You have not flagged any transaction.</div>}
      </section>

      <section className="card">
        <div className="side-head"><h3><Icon name="shield" /> Consent to see your personal details</h3></div>
        <p className="muted small">An administrator sees your name and e-mail address masked. They can ask to see them for one flagged transaction. Consent lasts 72 hours and you can revoke it at any time.</p>
        {consents.length ? consents.map((c) => {
          const live = c.state === "granted" && !!c.expiresAt && now < c.expiresAt;
          return (
            <div key={c.id} className="flag-card" style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}>
              <div className="side-head" style={{ margin: 0 }}>
                <strong>{c.about ?? "A flagged transaction"}</strong>
                <span className={`role ${c.state === "pending" ? "invited" : c.state === "granted" && live ? "" : "declined"}`}>
                  {c.state === "pending" ? "Waiting for your answer" : c.state === "granted" ? (live ? `Granted until ${fmtTime(c.expiresAt ?? 0)}` : "Expired") : c.state === "denied" ? "Denied" : "Revoked"}
                </span>
              </div>
              <p className="muted small">Requested {fmtTime(c.ts)}</p>
              {c.reason && <p className="small"><strong>Reason given by the administrator:</strong> {c.reason}</p>}
              {c.state === "pending" && (
                <div className="row">
                  <button type="button" className="btn" onClick={() => void act("decideConsent", [c.id, false], "Consent denied")}>Deny</button>
                  <button type="button" className="btn primary" onClick={() => void act("decideConsent", [c.id, true], "Consent granted for 72 hours")}><Icon name="check" /> Grant for 72 hours</button>
                </div>
              )}
              {live && <div className="row"><button type="button" className="btn" onClick={() => void act("revokeConsent", [c.id], "Consent revoked")}>Revoke consent</button></div>}
            </div>
          );
        }) : <div className="empty-sm">Nobody has asked to see your details.</div>}
      </section>

      <section className="card">
        <div className="side-head"><h3>Who saw your details</h3><span className="muted small">Every display is logged</span></div>
        {access.length ? (
          <ul className="steps">{access.map((a, i) => <li key={i}>An administrator viewed your name and e-mail address <span className="muted small">{fmtTime(a.ts)}</span></li>)}</ul>
        ) : <div className="empty-sm">Nobody has seen your unmasked details.</div>}
      </section>
    </div>
  );
}
