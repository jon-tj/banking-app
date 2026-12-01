import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Icon, MoneyInput, SplitPreview, TargetOptions, Verdict } from "@/components/bank/ui";
import { digits, isRouter, transfer, won } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { toast, update, useAuthed, type useBank } from "@/lib/bank/store";

export const Route = createFileRoute("/transfer")({
  validateSearch: strSearch("from", "to"),
  head: () => pageHead("Transfer", "Send money from your accounts to your groups, your other accounts, or anyone’s spending account."),
  component: TransferPage,
});

function TransferPage() {
  const v = useAuthed();
  const search = Route.useSearch();
  if (!v) return null;
  return <TransferForm key={`${v.me}-${search.from ?? ""}-${search.to ?? ""}`} v={v} preFrom={search.from} preTo={search.to} />;
}

type V = NonNullable<ReturnType<typeof useBank>>;

function RulesCard() {
  const ok = <Icon name="check" className="ok" />;
  const no = <Icon name="x" className="no" />;
  return (
    <aside className="card side rules">
      <h3>What can go where</h3>
      <table>
        <thead><tr><th>From ↓ To →</th><th>Spending</th><th>Your savings</th><th>Your groups</th></tr></thead>
        <tbody>
          <tr><th>Your spending</th><td>{ok}</td><td>{ok}</td><td>{ok}</td></tr>
          <tr><th>Your savings</th><td>{ok}<span className="tiny">yours</span></td><td>{ok}</td><td>{no}</td></tr>
          <tr><th>Group</th><td>{no}</td><td>{no}</td><td>{no}</td></tr>
        </tbody>
      </table>
      <p className="muted small">
        Anyone can send to a spending account using its number. Money in a group only leaves as a payment by the owner or a
        payer. Sending to a router or group number splits the amount by its rules.
      </p>
    </aside>
  );
}

function TransferForm({ v, preFrom, preTo }: { v: V; preFrom: string | undefined; preTo: string | undefined }) {
  const navigate = useNavigate();
  const me = v.me;
  const froms = v.myPersonal();
  const tos = v.transferTargets();
  const [fromId, setFromId] = useState(preFrom || froms.find((a) => a.type === "spending")?.id || froms[0]?.id || "");
  const [toId, setToId] = useState(preTo && tos.some((t) => t.id === preTo) ? preTo : "");
  const [no, setNo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  const from = v.acct(fromId);
  const to = toId === "__no" ? v.byNumber(no) : v.target(toId);
  let why = "";
  if (toId === "__no" && no.trim() && !to) why = "No open account has this number.";
  else if (to) why = v.transferBlock(me, from, to);
  const amt = digits(amount);

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const stop = why || (!to && "Choose a destination.");
    if (stop) return toast(stop, "error");
    if (amt <= 0) return toast("Enter an amount above ₩0.", "error");
    if (!to || !from) return;
    update((s) => { transfer(s, from.id, to.id, amt, me, memo.trim()); });
    toast(`Sent ${won(amt)} to ${v.label(to.id)}`);
    if (to.group) void navigate({ to: "/group/$id", params: { id: to.group } });
    else void navigate({ to: "/account/$id", params: { id: v.acct(to.id)?.owner === me ? to.id : from.id } });
  };

  return (
    <>
      <div className="pagehead">
        <h1 className="page-title">Transfer</h1>
        <p className="muted">Send money from your accounts to your groups, your other accounts, or anyone’s spending account by its number.</p>
      </div>
      <div className="two-col">
        <form className="card form" onSubmit={submit}>
          <label className="field"><span>From</span>
            <select name="from" value={fromId} onChange={(e) => setFromId(e.target.value)}><TargetOptions v={v} list={froms} /></select>
            <small className="bal-hint">{from ? `Balance ${won(v.balance(from.id))}` : ""}</small>
          </label>
          <label className="field"><span>To</span>
            <select name="to" value={toId} onChange={(e) => setToId(e.target.value)}>
              <option value="">Choose…</option>
              <TargetOptions v={v} list={tos} />
              <option value="__no">Another account number…</option>
            </select>
          </label>
          {toId === "__no" && (
            <label className="field"><span>Account number</span>
              <input name="no" inputMode="numeric" placeholder="1002-00-0000000" autoComplete="off" value={no} onChange={(e) => setNo(e.target.value)} />
            </label>
          )}
          <label className="field"><span>Amount (KRW)</span><MoneyInput value={amount} onChange={setAmount} placeholder="0" /></label>
          <label className="field"><span>Message <span className="muted">(optional)</span></span>
            <input name="memo" maxLength={60} autoComplete="off" value={memo} onChange={(e) => setMemo(e.target.value)} />
          </label>
          <Verdict why={why} ok={to ? (isRouter(to) ? `The amount will be split by the rules of ${v.label(to.id)}.` : `You can send to ${v.label(to.id)}.`) : null} />
          {!why && to && isRouter(to) && amt > 0 && <SplitPreview v={v} rt={to} amount={amt} />}
          <button className="btn primary block" disabled={!!why}><Icon name="arrows" /> Transfer</button>
        </form>
        <RulesCard />
      </div>
    </>
  );
}
