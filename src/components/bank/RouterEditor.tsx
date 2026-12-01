import { useState, type FormEvent, type ReactNode } from "react";

import {
  RULE_MAX, currentVersion, digits, fmtMoney, fmtTime, ruleActive, won,
  type Router, type RouterScope, type RouterVersion, type Rule, type Target, type View,
} from "@/lib/bank/core";
import { toast, useAct } from "@/lib/bank/store";

import { Icon, MoneyInput, SplitPreview } from "./ui";

export function RouterEditor({ v, rt, targets, restTargets = targets, canEdit, head }: {
  v: View; rt: Router; targets: Target[]; restTargets?: Target[]; canEdit: boolean; head: ReactNode;
}) {
  const act = useAct();
  const fresh = () => ({
    rest: rt.rest, scope: (rt.scope ?? "all") as RouterScope,
    rules: rt.rules.map((r) => ({ to: r.to, mode: r.mode, value: r.value })),
  });
  const [draft, setDraft] = useState(fresh);
  const [drag, setDrag] = useState<number | null>(null);
  const [sample, setSample] = useState(rt.group ? "30,000" : "3,000,000");
  const [sampleSalary, setSampleSalary] = useState(true);
  const versions = [...(rt.versions ?? [])].reverse();
  const now = currentVersion(rt);
  const full = draft.rules.length >= RULE_MAX;
  const setRule = (i: number, patch: Partial<Rule>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const move = (from: number, to: number) =>
    setDraft((d) => {
      const moved = d.rules[from];
      if (!moved || to < 0 || to >= d.rules.length) return d;
      const rules = [...d.rules];
      rules.splice(from, 1);
      rules.splice(to, 0, moved);
      return { ...d, rules };
    });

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
    const over = draft.rules.reduce((sum, r) => sum + (r.mode === "pct" ? r.value : 0), 0) > 100;
    if (draft.rules.length > RULE_MAX) return toast(`A router can have at most ${RULE_MAX} rules.`, "error");
    void act("saveRouter", [rt.id, draft.rules, draft.rest, draft.scope],
      over ? "Rules saved. The percentages add up to more than 100%, so later rules may receive less or nothing." : "Rules saved");
  };

  return (
    <>
      {head}
      <div className="two-col">
        <form className="card form" onSubmit={submit}>
          <h3>Rules <span className="muted small">applied top to bottom{canEdit && draft.rules.length > 1 ? " · drag or use the arrows to reorder" : ""}</span></h3>
          <div className="rule-list">
            {draft.rules.length ? draft.rules.map((r, i) => {
              const off = !!r.to && !ruleActive(v.s, rt, r);
              return (
                <div className={`rule ${drag === i ? "dragging" : ""}`} key={i}
                  onDragOver={(e) => {
                    if (drag === null) return;
                    e.preventDefault();
                  }}
                  onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }}>
                  <span className={`rule-n ${off ? "off" : ""} ${canEdit ? "grab" : ""}`} draggable={canEdit}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(i));
                      const row = e.currentTarget.parentElement;
                      if (row) e.dataTransfer.setDragImage(row, 16, 20);
                      setDrag(i);
                    }}
                    onDragEnd={() => setDrag(null)}
                    title={off ? "Inactive: the account is closed, or you are no longer a member of its group. It takes nothing." : canEdit ? "Drag to reorder" : undefined}>{i + 1}</span>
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
                    <div className="rule-acts">
                      <button type="button" className="icon-btn plain" title="Move up" aria-label={`Move rule ${i + 1} up`}
                        disabled={i === 0} onClick={() => move(i, i - 1)}><Icon name="up" /></button>
                      <button type="button" className="icon-btn plain" title="Move down" aria-label={`Move rule ${i + 1} down`}
                        disabled={i === draft.rules.length - 1} onClick={() => move(i, i + 1)}><Icon name="down" /></button>
                      <button type="button" className="icon-btn" title="Remove rule" aria-label={`Remove rule ${i + 1}`}
                        onClick={() => setDraft((d) => ({ ...d, rules: d.rules.filter((_, j) => j !== i) }))}>
                        <Icon name="trash" />
                      </button>
                    </div>
                  ) : <span />}
                </div>
              );
            }) : <p className="muted small">No rules yet: everything goes to the account below.</p>}
          </div>
          {canEdit && (
            <button type="button" className="btn ghost" disabled={full}
              onClick={() => setDraft((d) => ({ ...d, rules: [...d.rules, { to: "", mode: "pct", value: 10 }] }))}>
              <Icon name="plus" /> Add rule
            </button>
          )}
          {canEdit && full && <p className="muted small">A router can have at most {RULE_MAX} rules.</p>}
          {!rt.group && (
            <label className="field">
              <span>Applies to</span>
              <select name="scope" disabled={!canEdit} value={draft.scope} onChange={(e) => setDraft((d) => ({ ...d, scope: e.target.value === "salary" ? "salary" : "all" }))}>
                <option value="all">Every incoming amount</option>
                <option value="salary">Salary only</option>
              </select>
              {draft.scope === "salary" && <small className="muted">Only a deposit marked “This is my salary” is split. Anything else goes entirely to the account below.</small>}
            </label>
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
          {draft.scope === "salary" && (
            <label className="switch">
              <input type="checkbox" checked={sampleSalary} onChange={(e) => setSampleSalary(e.target.checked)} /><span /> It is a salary deposit
            </label>
          )}
          <SplitPreview v={v} rt={{ owner: rt.owner, ...draft }} amount={digits(sample)} salary={sampleSalary} />
          <p className="muted small">Rules are applied top to bottom. Each percentage is taken of the full amount received, and no rule takes more than what is still left.</p>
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
                  {v.s.tx.filter((t) => t.via === d.id).flatMap((t) => [
                    <li key={t.id}>
                      <span>↳ {v.label(t.to)} <span className="muted small">{t.memo}{t.rv ? ` · rules version ${t.rv}` : ""}</span></span><span>{won(t.amount)}</span>
                    </li>,
                    // A share sent to a group's router, split again by that router.
                    ...v.s.tx.filter((x) => x.via === t.id).map((x) => (
                      <li key={x.id} style={{ paddingLeft: 18 }}>
                        <span>↳ {v.label(x.to)} <span className="muted small">{x.memo}{x.rv ? ` · group rules version ${x.rv}` : ""}</span></span><span>{won(x.amount)}</span>
                      </li>
                    )),
                  ])}
                </ul>
              </li>
            ))}
          </ul>
        ) : <div className="empty-sm">Nothing received yet.</div>}
      </section>
      <section className="card">
        <div className="side-head"><h3>Rule versions</h3><span className="muted small">Every save is kept. Past versions can’t be changed.</span></div>
        {versions.length ? (
          <ul className="routed">
            {versions.map((ver) => <VersionRow key={ver.n} v={v} ver={ver} current={ver.n === now?.n} personal={!rt.group} />)}
          </ul>
        ) : <div className="empty-sm">No version saved yet.</div>}
      </section>
    </>
  );
}

function VersionRow({ v, ver, current, personal }: { v: View; ver: RouterVersion; current: boolean; personal: boolean }) {
  return (
    <li>
      <div className="routed-head">
        <span><strong>Version {ver.n}</strong> <span className="muted small">saved {fmtTime(ver.ts)}</span></span>
        <span className={`role ${current ? "invited" : ""}`}>{current ? "In use" : "Past version"}</span>
      </div>
      <ul>
        {ver.rules.map((r, i) => (
          <li key={i}><span>{i + 1}. {v.label(r.to)}</span><span>{r.mode === "pct" ? `${r.value}%` : won(r.value)}</span></li>
        ))}
        <li><span>Everything left → {v.label(ver.rest)}</span><span /></li>
        {personal && <li><span className="muted small">Applies to {ver.scope === "salary" ? "salary only" : "every incoming amount"}</span><span /></li>}
      </ul>
    </li>
  );
}
