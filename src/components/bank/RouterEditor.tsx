import { useState, type FormEvent, type ReactNode } from "react";

import { digits, fmtMoney, fmtTime, ruleActive, ruleGroups, won, type Router, type Rule, type Target, type View } from "@/lib/bank/core";
import { toast, useAct } from "@/lib/bank/store";

import { Icon, MoneyInput, SplitPreview } from "./ui";

export function RouterEditor({ v, rt, targets, restTargets = targets, canEdit, head }: {
  v: View; rt: Router; targets: Target[]; restTargets?: Target[]; canEdit: boolean; head: ReactNode;
}) {
  const act = useAct();
  const fresh = () => ({ rest: rt.rest, rules: rt.rules.map((r) => ({ ...r })) });
  const [draft, setDraft] = useState(fresh);
  const [drag, setDrag] = useState<number | null>(null);
  const [sample, setSample] = useState(rt.group ? "30,000" : "3,000,000");
  const setRule = (i: number, patch: Partial<Rule>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const move = (from: number, to: number) =>
    setDraft((d) => {
      const moved = d.rules[from];
      if (!moved || to < 0 || to >= d.rules.length) return d;
      const groups = ruleGroups(d.rules);
      const source = groups.findIndex((g) => g.includes(moved));
      const targetRule = d.rules[to];
      const target = groups.findIndex((g) => targetRule && g.includes(targetRule));
      const members = groups[source];
      if (!members || target < 0) return d;
      if (source === target) {
        const rules = [...d.rules];
        rules.splice(from, 1);
        rules.splice(to, 0, moved);
        return { ...d, rules };
      }
      groups.splice(source, 1);
      groups.splice(target, 0, members);
      return { ...d, rules: groups.flat() };
    });

  const regroup = (i: number) => setDraft((d) => {
    const current = d.rules[i];
    const previous = d.rules[i - 1];
    if (!current || !previous) return d;
    const groups = ruleGroups(d.rules);
    const members = groups.find((g) => g.includes(current));
    const prior = groups.find((g) => g.includes(previous));
    if (!members || !prior) return d;
    const joined = !!current.group && current.group === previous.group;
    const affected = joined ? members.slice(members.indexOf(current)) : [...prior, ...members];
    const group = joined ? crypto.randomUUID() : previous.group || crypto.randomUUID();
    return { ...d, rules: d.rules.map((r) => affected.includes(r) ? { ...r, group } : r) };
  });
  const groups = ruleGroups(draft.rules);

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
    const takesAll = groups.some((group) => group.reduce((sum, r) => sum + (r.mode === "pct" ? r.value : 0), 0) > 100)
      || draft.rules.slice(0, -1).some((r) => r.mode === "pct" && r.value >= 100);
    void act("saveRouter", [rt.id, draft.rules, draft.rest],
      takesAll ? "Rules saved. Allocations are capped by what is left; later rules may receive less or nothing." : "Rules saved");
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
              const stage = groups.findIndex((g) => g.includes(r));
              const members = groups[stage] ?? [];
              const position = members.indexOf(r);
              const joined = position > 0;
              const number = `${stage + 1}${members.length > 1 ? position < 26 ? String.fromCharCode(97 + position) : `.${position + 1}` : ""}`;
              return (
                <div className="rule-entry" key={i}>
                  <div className="rule-group-line">
                    <span className="muted small">{joined ? `Group ${stage + 1} · shared remainder` : `Group ${stage + 1}`}</span>
                    {canEdit && i > 0 && <button type="button" className="btn ghost rule-group-toggle"
                      aria-label={joined ? `Start new group at rule ${i + 1}` : `Group rule ${i + 1} with previous`}
                      title={joined ? "Start a new group here" : "Share the previous group’s remainder"}
                      onClick={() => regroup(i)}><Icon name={joined ? "x" : "split"} />{joined ? "Separate" : "Group with previous"}</button>}
                  </div>
                <div className={`rule ${joined ? "grouped" : ""} ${drag === i ? "dragging" : ""}`}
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
                    title={off ? "Inactive: the account is closed, or you are no longer a member of its group. It takes nothing." : canEdit ? "Drag to reorder" : undefined}>{number}</span>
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
          <p className="muted small">Each group starts with what the previous group left. Percentages in the same group use that shared amount.</p>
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
