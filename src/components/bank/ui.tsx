import { Link } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";

import {
  CATEGORY_LABEL, FLAG_LABEL, PAGE_SIZE, TEMPLATES, TYPES, VIS, fmtDate, fmtMoney, initials, isRouter, won,
  type Account, type Flag, type Group, type Period, type Splittable, type Target, type Tx, type View,
} from "@/lib/bank/core";
import { toast, useAct, useToasts } from "@/lib/bank/store";

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  arrows: '<path d="M4 7h15l-4-4"/><path d="M20 17H5l4 4"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  split: '<path d="M3 12h6"/><path d="M9 12c4 0 5-6 11-6"/><path d="M9 12c4 0 5 6 11 6"/><path d="m17 3 3 3-3 3"/><path d="m17 15 3 3-3 3"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/>',
  vault: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5V7M12 17v-1.5M15.5 12H17M7 12h1.5"/>',
  funnel: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.7c1.8.7 3 2.5 3.5 5.3"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13"/><path d="M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  out: '<path d="M15 4h4v16h-4"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  grip: '<path d="M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4 2.5 4H5"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/>',
} as const;
export type IconName = keyof typeof ICONS;

// The paths are fixed strings from this file, never user input.
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
  );
}

export const hueStyle = (h: number) => ({ "--h": h }) as CSSProperties;

export function Avatar({ v, uid, size = "" }: { v: View; uid: string; size?: string }) {
  const u = v.user(uid);
  return (
    <span className={`avatar ${size}`} style={hueStyle(u?.hue ?? 220)} title={u?.name}>
      {initials(u?.name)}
    </span>
  );
}

export function TypeChip({ a }: { a: Account }) {
  const t = TYPES[a.type];
  return (
    <span className={`chip t-${a.type}`}>
      <Icon name={t.icon} />
      {t.short || t.label}
    </span>
  );
}
export function TemplateChip({ g }: { g: Group }) {
  const t = TEMPLATES[g.template];
  return (
    <span className="chip t-owt">
      <Icon name={t.icon} />
      {t.label}
    </span>
  );
}
export function VisChip({ g }: { g: Group }) {
  const t = VIS[g.visibility];
  return (
    <span className={`chip v-${g.visibility}`} title={t.text}>
      <Icon name={t.icon} />
      {t.label}
    </span>
  );
}

export function TargetOptions({ v, list, block }: { v: View; list: Target[]; block?: (x: Target) => string }) {
  return (
    <>
      {list.map((x) => (
        <option key={x.id} value={x.id}>
          {v.label(x.id)} — {v.kindOf(x)}
          {block?.(x) ? " (not allowed)" : ""}
        </option>
      ))}
    </>
  );
}

export function MoneyInput({ value, onChange, className = "money", ...rest }: {
  value: string; onChange: (v: string) => void; className?: string; placeholder?: string; "aria-label"?: string; disabled?: boolean;
}) {
  return (
    <input className={className} inputMode="numeric" autoComplete="off" value={value} onChange={(e) => onChange(fmtMoney(e.target.value))} {...rest} />
  );
}

export function CopyNo({ no, title = "Copy account number" }: { no: string; title?: string }) {
  return (
    <button
      type="button"
      className="no-copy"
      title={title}
      onClick={() => {
        try {
          void navigator.clipboard.writeText(no);
        } catch {
          /* clipboard blocked */
        }
        toast("Account number copied");
      }}
    >
      {no} <Icon name="copy" />
    </button>
  );
}

export function Verdict({ why, ok }: { why: string; ok?: ReactNode }) {
  if (!why && !ok) return <p className="verdict" />;
  return (
    <p className={`verdict ${why ? "bad" : "good"}`}>
      <Icon name={why ? "x" : "check"} /> <span>{why || ok}</span>
    </p>
  );
}

// An action that may be blocked. The reason is shown as text under the
// buttons, so it is visible on phones too.
export type Action = {
  ic: IconName;
  text: string;
  allowed?: boolean;
  why?: string;
  primary?: boolean;
  link: (className: string, children: ReactNode) => ReactNode;
};
export function Actions({ list }: { list: Action[] }) {
  const reasons = list.filter((a) => a.allowed === false && a.why);
  return (
    <>
      <div className="actions">
        {list.map((a) =>
          a.allowed === false ? (
            <span key={a.text} className="btn disabled" aria-disabled="true">
              <Icon name="lock" /> {a.text}
            </span>
          ) : (
            <span key={a.text} style={{ display: "contents" }}>
              {a.link(`btn ${a.primary ? "primary" : ""}`, <><Icon name={a.ic} /> {a.text}</>)}
            </span>
          ),
        )}
      </div>
      {reasons.length > 0 && (
        <p className="why">
          <Icon name="lock" />
          <span>
            {reasons.map((a) => (
              <span key={a.text} style={{ display: "block" }}>
                <strong>{a.text}:</strong> {a.why}
              </span>
            ))}
          </span>
        </p>
      )}
    </>
  );
}

export function Missing({ msg = "This page doesn’t exist, or you don’t have access to it." }: { msg?: string }) {
  return (
    <div className="empty">
      <h2>Nothing here</h2>
      <p className="muted">{msg}</p>
      <Link className="btn" to="/home">Back to accounts</Link>
    </div>
  );
}

export function BackLink({ children, ...to }: { children: ReactNode } & ({ to: "/home" | "/" } | { to: "/group/$id" | "/group/$id/settings"; id: string })) {
  const kids = <><Icon name="back" /> {children}</>;
  if ("id" in to) return <Link className="back" to={to.to} params={{ id: to.id }}>{kids}</Link>;
  return <Link className="back" to={to.to}>{kids}</Link>;
}

/* ---------- activity ---------- */

export function FlagChip({ f }: { f: Flag }) {
  return (
    <span className={`role ${f.state === "resolved" ? "" : "invited"}`}>
      <Icon name="flag" /> {f.state === "resolved" ? `Resolved · ${f.outcome ?? ""}` : `Flagged · ${FLAG_LABEL[f.state]}`}
    </span>
  );
}

type Described = { inc: boolean; title: string; ic: IconName; sub: string[]; by: string };

function describeTx(v: View, t: Tx, inside: Set<string>, hideOthers: boolean): Described {
  const inc = !!t.to && inside.has(t.to);
  const groupSide = (id: string | undefined) => !!(v.acct(id)?.group || v.routerById(id)?.group);
  const sub: string[] = [];
  let title: string;
  let ic: IconName;
  let by = t.actor === v.me ? "by you" : `by ${v.firstName(t.actor)}`;
  if (t.type === "deposit") {
    title = t.payer || "Deposit";
    ic = "download";
    sub.push(v.routerById(t.to) ? "Deposit to router" : "Deposit");
    if (t.memo) sub.push(t.memo);
  } else if (t.type === "payment") {
    title = t.payee ?? "Payment";
    ic = "send";
    sub.push(t.ref ? t.ref : "Payment");
    if (t.category) sub.push(CATEGORY_LABEL[t.category]);
    if (inside.size > 1) sub.push(`from ${v.acct(t.from)?.name ?? ""}`);
  } else if (inc && groupSide(t.to)) {
    // A contribution: named after the member, not their private account.
    const hidden = !t.actor || (hideOthers && t.actor !== v.me);
    title = hidden ? "A member" : t.actor === v.me ? "You" : (v.user(t.actor)?.name ?? "Someone");
    ic = t.via ? "split" : "arrows";
    sub.push("Contribution");
    const cause = t.via ? v.txById(t.via) : undefined;
    const src = cause ? v.routerById(cause.to) : undefined;
    if (src && !src.group) sub.push(hidden ? "via router" : `via ${t.actor === v.me ? "your" : v.firstName(t.actor) + "’s"} router`);
    if (src && src.group && !inside.has(src.id)) sub.push("via group number");
    const dest = v.routerById(t.to);
    if (dest) sub.push(`split into ${v.split(dest, t.amount).length} accounts`);
    else if (inside.size > 1) sub.push(`to ${v.acct(t.to)?.name ?? ""}`);
    if (t.memo && !t.via) sub.push(t.memo);
    if (t.via && cause?.memo) sub.push(cause.memo);
    if (v.causeAmount(t)) sub.push(`from ${won(v.causeAmount(t))} received`);
    if (hidden) by = "";
  } else {
    const other = inc ? t.from : t.to;
    title = v.label(other);
    ic = v.routerById(other) ? "split" : "arrows";
    sub.push(inc ? "Transfer in" : "Transfer out");
    if (t.via) {
      const d = v.txById(t.via);
      if (d?.payer) sub.push(`${d.payer} ${(d.memo || "").toLowerCase()}`.trim());
    }
    if (v.causeAmount(t)) sub.push(`from ${won(v.causeAmount(t))} received`);
    if (t.memo) sub.push(t.memo);
    if (t.via) by = "auto · router";
  }
  return { inc, title, ic, sub, by };
}

function TxRow({ v, t, d }: { v: View; t: Tx; d: Described }) {
  const act = useAct();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const flag = v.flagOf(t.id);
  const mayFlag = v.canFlag(v.me, t) && (!flag || flag.state === "resolved");
  return (
    <li className="tx" style={{ flexWrap: "wrap" }}>
      <span className={`tx-ic ${d.inc ? "in" : "out"}`}><Icon name={d.ic} /></span>
      <div className="tx-main">
        <div className="tx-title">{d.title}</div>
        <div className="tx-sub">
          {fmtDate(t.ts)} · {d.sub.join(" · ")}
          {d.by && <> · <span className="actor">{d.by}</span></>}
        </div>
        {flag && <div style={{ marginTop: 4 }}><FlagChip f={flag} /></div>}
      </div>
      <div className={`tx-amt ${d.inc ? "in" : "out"}`}>{d.inc ? "+" : "−"}{won(t.amount).replace("−", "")}</div>
      {mayFlag && (
        <button type="button" className="icon-btn" title="Flag as unauthorised" aria-label={`Flag ${d.title} as unauthorised`} onClick={() => setOpen((o) => !o)}>
          <Icon name="flag" />
        </button>
      )}
      {open && mayFlag && (
        <form className="rename" style={{ flexBasis: "100%" }}
          onSubmit={(ev) => {
            ev.preventDefault();
            void act("flagTx", [t.id, reason], "Transaction flagged. Follow it under Reports.").then((ok) => { if (ok !== null) { setOpen(false); setReason(""); } });
          }}>
          <input autoFocus aria-label="Why is this transaction unauthorised?" placeholder="Why is this transaction unauthorised?" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn primary">Flag</button>
        </form>
      )}
    </li>
  );
}

export function ActivityCard({ v, ids, hideOthers = false, note = "Every entry shows who acted" }: {
  v: View; ids: Set<string>; hideOthers?: boolean; note?: string;
}) {
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const [period, setPeriod] = useState<Period>("all");
  const [who, setWho] = useState("");
  const [all, setAll] = useState(false);
  const q = who.trim().toLowerCase();
  const list = v.activity(ids, filter, period)
    .map((t) => ({ t, d: describeTx(v, t, ids, hideOthers) }))
    .filter((x) => !q || x.d.title.toLowerCase().includes(q));
  const tab = (f: typeof filter, text: string) => (
    <button type="button" className={filter === f ? "on" : ""} onClick={() => { setFilter(f); setAll(false); }}>{text}</button>
  );
  const per = (p: Period, text: string) => (
    <button type="button" className={period === p ? "on" : ""} onClick={() => { setPeriod(p); setAll(false); }}>{text}</button>
  );
  return (
    <section className="card">
      <div className="side-head"><h3>Activity</h3><span className="muted small">{note}</span></div>
      <div className="controls filters">
        <div className="seg mini" role="group" aria-label="Show">{tab("all", "All")}{tab("in", "Money in")}{tab("out", "Money out")}</div>
        <div className="seg mini" role="group" aria-label="Activity period">{per("30", "30 days")}{per("90", "90 days")}{per("all", "All time")}</div>
        <input className="search" aria-label="Filter by counterparty" placeholder="Counterparty…" value={who} onChange={(e) => { setWho(e.target.value); setAll(false); }} />
      </div>
      {list.length ? (
        <>
          <ul className="txs">
            {(all ? list : list.slice(0, PAGE_SIZE)).map(({ t, d }) => <TxRow key={t.id} v={v} t={t} d={d} />)}
          </ul>
          {!all && list.length > PAGE_SIZE && (
            <button type="button" className="btn block" onClick={() => setAll(true)}>Show all {list.length} transactions</button>
          )}
        </>
      ) : (
        <div className="empty-sm">No transactions here.</div>
      )}
    </section>
  );
}

/* ---------- router split preview ---------- */

export function SplitPreview({ v, rt, amount, salary = true }: { v: View; rt: Splittable; amount: number; salary?: boolean }) {
  if (!amount) return <p className="muted small">Enter an amount to see the split.</p>;
  return (
    <ul className="split">
      {v.split(rt, amount, salary).map((p, i) => {
        const a = v.acct(p.to);
        const again = v.routerById(p.to);
        return (
          <li key={i} className={a ? "t-" + a.type : ""}>
            <span className="split-bar"><span style={{ width: `${(p.amount / amount) * 100}%` }} /></span>
            <span className="split-row">
              <span>{v.label(p.to)} <span className="muted small nowrap">{p.why}</span></span>
              <strong>{won(p.amount)}</strong>
            </span>
            {again && (
              <ul className="split-again">
                {v.split(again, p.amount).map((q, j) => (
                  <li key={j}><span>↳ {v.acct(q.to)?.name ?? v.label(q.to)} <span className="muted small nowrap">{q.why}</span></span><span>{won(q.amount)}</span></li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Toasts() {
  const list = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast ${t.kind} ${t.hide ? "hide" : ""}`}>
          <Icon name={t.kind === "error" ? "x" : "check"} />
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

export { isRouter };
