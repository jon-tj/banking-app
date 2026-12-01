import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { BackLink, Icon } from "@/components/bank/ui";
import { TEMPLATES, TEMPLATE_KEYS, VIS, VIS_KEYS, digits, makeNo, newId, type Account, type Group, type TemplateKey, type View, type Visibility } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { toast, update, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/setup")({
  validateSearch: strSearch("template"),
  head: () => pageHead("Set up a group", "Start a couple, club, church or custom group at FBD Bank from a template."),
  component: SetupPage,
});

function SetupPage() {
  const v = useAuthed();
  const search = Route.useSearch();
  if (!v) return null;
  const start = TEMPLATE_KEYS.find((k) => k === search.template) ?? "couple";
  return <SetupForm key={v.me} v={v} start={start} />;
}

type Budget = { name: string; pct: number };
const DEFAULT_BUDGETS = (): Budget[] => [{ name: "Marketing", pct: 20 }, { name: "Materials", pct: 30 }, { name: "Joint exercises", pct: 50 }];

function SetupForm({ v, start }: { v: View; start: TemplateKey }) {
  const navigate = useNavigate();
  const me = v.me;
  const others = v.s.users.filter((u) => u.id !== me);
  const [k, setK] = useState<TemplateKey>(start);
  const [name, setName] = useState(TEMPLATES[start].name);
  const [vis, setVis] = useState<Visibility>(TEMPLATES[start].visibility);
  const [partner, setPartner] = useState(others[0]?.id ?? "");
  const [pct, setPct] = useState("30");
  const [budgets, setBudgets] = useState(DEFAULT_BUDGETS);
  const [err, setErr] = useState("");
  const t = TEMPLATES[k];
  const sum = budgets.reduce((s, b) => s + b.pct, 0);
  const pick = (key: TemplateKey) => {
    setK(key);
    setName(TEMPLATES[key].name);
    setVis(TEMPLATES[key].visibility);
    setBudgets(DEFAULT_BUDGETS());
    setErr("");
  };
  const setBudget = (i: number, patch: Partial<Budget>) => setBudgets((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const gname = name.trim() || t.name;
    if (k === "club") {
      if (budgets.some((b) => !b.name.trim())) return setErr("Give every budget a name.");
      if (sum !== 100) return setErr("The budgets must add up to exactly 100%.");
    }
    const share = k === "couple" ? digits(pct) : 0;
    if (k === "couple" && (share < 1 || share > 100)) return setErr("Choose a share between 1 and 100%.");

    const id = newId("g");
    update((s) => {
      const g: Group = { id, name: gname, template: k, visibility: vis, owner: me, members: [], created: Date.now() };
      if (k === "couple" && partner) g.members.push({ user: partner, role: "payer", state: "invited", invited: Date.now() });
      s.groups.push(g);
      const mk = (n: string, i = 0): Account => {
        const a: Account = { id: `${id}-${i}`, type: "owt", group: id, name: n, no: makeNo("owt"), created: Date.now() };
        s.accounts.push(a);
        return a;
      };
      if (k === "club") {
        const accts = budgets.map((b, i) => mk(b.name.trim(), i));
        s.routers.push({
          id: "rt-" + id, group: id, no: makeNo("router"), rest: accts[accts.length - 1]?.id ?? "",
          rules: accts.slice(0, -1).map((a, i) => ({ to: a.id, mode: "pct" as const, value: budgets[i]?.pct ?? 0 })),
        });
      } else {
        const a = mk(gname);
        if (k === "couple") {
          let rt = s.routers.find((r) => r.owner === me);
          const sp = s.accounts.find((x) => x.owner === me && !x.closed && x.type === "spending");
          if (!rt && sp) {
            rt = { id: "rt-" + me, owner: me, no: makeNo("router"), rest: sp.id, rules: [] };
            s.routers.push(rt);
          }
          if (rt) rt.rules.unshift({ to: a.id, mode: "pct", value: share });
        }
      }
    });
    toast(k === "couple" ? `${gname} is set up. Invitation sent to ${v.firstName(partner)}` : `${gname} is set up`);
    void navigate({ to: "/group/$id", params: { id } });
  };

  return (
    <div className="narrow wider">
      <BackLink to="/home">Accounts</BackLink>
      <h1 className="page-title">Set up a group</h1>
      <p className="muted">Pick the template closest to your group. It only creates ordinary accounts, rules and settings, and you can change all of them later.</p>
      <form className="form" onSubmit={submit}>
        <div className="types four">
          {TEMPLATE_KEYS.map((key) => {
            const x = TEMPLATES[key];
            return (
              <label className="type t-owt" key={key}>
                <input type="radio" name="template" value={key} checked={k === key} onChange={() => pick(key)} />
                <span className="type-ic"><Icon name={x.icon} /></span>
                <strong>{x.label}</strong>
                <span className="muted small">{x.blurb}</span>
                <ul>{x.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
              </label>
            );
          })}
        </div>
        <div className="card form">
          <h3><Icon name={t.icon} /> {t.label}</h3>
          <label className="field"><span>Name</span><input name="gname" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></label>
          {k === "couple" && (
            <>
              <label className="field"><span>Partner</span>
                <select name="partner" value={partner} onChange={(e) => setPartner(e.target.value)}>
                  {others.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
                </select>
                <small className="muted">Invited as a payer, so both of you can pay bills. They join when they accept.</small>
              </label>
              <label className="field"><span>Your router sends this share of every income here</span>
                <div className="row nowrap">
                  <input name="pct" className="pct" inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d]/g, ""))} />
                  <span className="muted">%</span>
                </div>
                <small className="muted">
                  {v.routerOf(me) ? "A rule is added to your router." : "A router is created for you, with the rest going to your spending account."} Your partner sets their own share.
                </small>
              </label>
            </>
          )}
          {k === "club" && (
            <div className="field"><span>Budgets</span>
              <div>
                {budgets.map((b, i) => (
                  <div className="budget" key={i}>
                    <input value={b.name} placeholder="Budget name" aria-label="Budget name" onChange={(e) => setBudget(i, { name: e.target.value })} />
                    <div className="row nowrap">
                      <input className="pct" inputMode="numeric" aria-label="Percent" value={b.pct || ""} onChange={(e) => setBudget(i, { pct: Math.min(100, digits(e.target.value)) })} />
                      <span className="muted">%</span>
                    </div>
                    <button type="button" className="icon-btn" title="Remove" disabled={budgets.length < 2} onClick={() => setBudgets((bs) => bs.filter((_, j) => j !== i))}><Icon name="trash" /></button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn ghost" onClick={() => setBudgets((bs) => [...bs, { name: "", pct: 0 }])}><Icon name="plus" /> Add budget</button>
              <small className="muted">
                {sum === 100
                  ? <><Icon name="check" className="ok" /> Adds up to 100%. Each payment to the club number is split this way.</>
                  : <><Icon name="x" className="no" /> Adds up to {sum}%. It must be exactly 100%.</>}
              </small>
            </div>
          )}
          <div className="field"><span>Who sees contributions</span>
            <div className="vis-pick">
              {VIS_KEYS.map((key) => (
                <label key={key} className={`vis ${vis === key ? "on" : ""}`}>
                  <input type="radio" name="vis" value={key} checked={vis === key} onChange={() => setVis(key)} />
                  <span className="vis-top"><Icon name={VIS[key].icon} /> <strong>{VIS[key].label}</strong></span>
                  <span className="muted small">{VIS[key].text}</span>
                </label>
              ))}
            </div>
          </div>
          <p className="form-error">{err}</p>
          <button className="btn primary"><Icon name="check" /> Create {t.label.toLowerCase()} group</button>
        </div>
      </form>
    </div>
  );
}
