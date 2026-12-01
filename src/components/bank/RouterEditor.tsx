import { useState, type FormEvent, type ReactNode } from "react";

import { digits, fmtMoney, fmtTime, ruleActive, won, type Router, type Rule, type Target, type View } from "@/lib/bank/core";
import { toast, update } from "@/lib/bank/store";

import { Icon, MoneyInput, SplitPreview } from "./ui";

export function RouterEditor({ v, rt, targets, restTargets = targets, canEdit, head }: {
  v: View; rt: Router; targets: Target[]; restTargets?: Target[]; canEdit: boolean; head: ReactNode;
}) {
  const fresh = () => ({ rest: rt.rest, rules: rt.rules.map((r) => ({ ...r })) });
  const [draft, setDraft] = useState(fresh);
  const [sample, setSample] = useState(rt.group ? "30,000" : "3,000,000");
  const setRule = (i: number, patch: Partial<Rule>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const opts = (sel: string, includeEmpty: boolean, list: Target[]) => (
    <>
      {includeEmpty && <option value="">Choose account…</option>}
      {sel && !list.some((a) => a.id === sel) && <option value={sel}>{v.label(sel)} — inactive</option>}
      {list.map((a) => <option key={a.id} value={a.id}>{v.label(a.id)} — {v.kindOf(a)}</option>)}
    </>
  );
  const incoming = v.s.tx.filter((t) => t.to === rt.id).sort((a, b) => b.ts - a.ts).slice(0, 6);

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (draft.rules.some((r) => !r.to)) return toast("Choose an account for every rule.", "error");
    if (draft.rules.some((r) => r.value <= 0)) return toast("Every rule needs a value above zero.", "error");
    const pct = draft.rules.filter((r) => r.mode === "pct").reduce((s, r) => s + r.value, 0);
    update((s) => {
      const target = s.routers.find((x) => x.id === rt.id);
      if (target) {
        target.rules = draft.rules.map((r) => ({ ...r }));
        target.rest = draft.rest;
      }
    });
    toast(pct > 100 ? "Rules saved. Percentages add up to more than 100%, so later rules may get nothing." : "Rules saved");
  };

  return (
    <>
      {head}
      <div className="two-col">
        <form className="card form" onSubmit={submit}>
          <h3>Rules <span className="muted small">applied top to bottom</span></h3>
          <div className="rule-list">
            {draft.rules.length ? draft.rules.map((r, i) => {
              const off = !!r.to && !ruleActive(v.s, rt, r);
              return (
                <div className="rule" key={i}>
                  <span className={`rule-n ${off ? "off" : ""}`}
                    title={off ? "Inactive: the account is closed, or you are no longer a member of its group. It takes nothing." : undefined}>{i + 1}</span>
                  <select aria-label="Send to" disabled={!canEdit} value={r.to} onChange={(e) => setRule(i, { to: e.target.value })}>
                    {opts(r.to, true, targets)}
                  </select>
                  <div className="seg mini">
                    {(["pct", "fixed"] as const).map((m) => (
                      <button key={m} type="button" className={r.mode === m ? "on" : ""} disabled={!canEdit}
                        onClick={() => r.mode !== m && setRule(i, { mode: m, value: m === "pct" ? 10 : rt.group ? 5000 : 100000 })}>
                        {m === "pct" ? "%" : "₩"}
                      </button>
                    ))}
                  </div>
                  <input inputMode="numeric" disabled={!canEdit} aria-label={r.mode === "pct" ? "Percent" : "Amount"}
                    value={r.mode === "pct" ? (r.value || "") : fmtMoney(r.value)}
                    onChange={(e) => setRule(i, { value: r.mode === "pct" ? Math.min(100, digits(e.target.value)) : digits(e.target.value) })} />
                  {canEdit ? (
                    <button type="button" className="icon-btn" title="Remove rule"
                      onClick={() => setDraft((d) => ({ ...d, rules: d.rules.filter((_, j) => j !== i) }))}>
                      <Icon name="trash" />
                    </button>
                  ) : <span />}
                </div>
              );
            }) : <p className="muted small">No rules yet: everything goes to the account below.</p>}
          </div>
          {canEdit && (
            <button type="button" className="btn ghost"
              onClick={() => setDraft((d) => ({ ...d, rules: [...d.rules, { to: "", mode: "pct", value: 10 }] }))}>
              <Icon name="plus" /> Add rule
            </button>
          )}
          <label className="field rest">
            <span>Everything left goes to</span>
            <select disabled={!canEdit} value={draft.rest} onChange={(e) => setDraft((d) => ({ ...d, rest: e.target.value }))}>
              {opts(draft.rest, false, restTargets)}
            </select>
          </label>
          {canEdit ? (
            <div className="row end">
              <button type="button" className="btn" onClick={() => setDraft(fresh())}>Discard changes</button>
              <button className="btn primary"><Icon name="check" /> Save rules</button>
            </div>
          ) : (
            <p className="note"><Icon name="lock" /> Only the owner can change the rules.</p>
          )}
        </form>
        <aside className="card side">
          <h3>Preview</h3>
          <label className="field"><span>If this arrives</span><MoneyInput value={sample} onChange={setSample} /></label>
          <SplitPreview v={v} rt={{ owner: rt.owner, ...draft }} amount={digits(sample)} />
          <p className="muted small">Percentages are of the amount received. Each rule only takes what is left, so the total never exceeds the amount.</p>
        </aside>
      </div>
      <section className="card">
        <div className="side-head"><h3>Recently received</h3><span className="muted small">Each amount and the transfers it caused</span></div>
        {incoming.length ? (
          <ul className="routed">
            {incoming.map((d) => (
              <li key={d.id}>
                <div className="routed-head">
                  <span>
                    <Icon name={d.type === "deposit" ? "download" : "arrows"} />{" "}
                    <strong>{d.type === "deposit" ? d.payer : v.user(d.actor)?.name}</strong>{" "}
                    <span className="muted small">{fmtTime(d.ts)}{d.memo ? " · " + d.memo : ""}</span>
                  </span>
                  <strong>{won(d.amount)}</strong>
                </div>
                <ul>
                  {v.s.tx.filter((t) => t.via === d.id).map((t) => (
                    <li key={t.id}><span>↳ {v.label(t.to)} <span className="muted small">{t.memo}</span></span><span>{won(t.amount)}</span></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : <div className="empty-sm">Nothing received yet.</div>}
      </section>
    </>
  );
}
