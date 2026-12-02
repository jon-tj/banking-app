import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Icon, MoneyInput, SplitPreview, TargetOptions, Verdict } from "@/components/bank/ui";
import { digits, isRouter, won } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { toast, useAct, useAuthed, type useBank } from "@/lib/bank/store";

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
        payer. Sending to a router or group number splits the amount by its rules. Savings only go to your own spending
        or savings accounts, never to a router.
      </p>
    </aside>
  );
}

function TransferForm({ v, preFrom, preTo }: { v: V; preFrom: string | undefined; preTo: string | undefined }) {
  const navigate = useNavigate();
  const act = useAct();
  const me = v.me;
  const froms = v.myPersonal();
  const tos = v.transferTargets();
  const [fromId, setFromId] = useState(preFrom || froms.find((a) => a.type === "spending")?.id || froms[0]?.id || "");
  const [toId, setToId] = useState(preTo && tos.some((t) => t.id === preTo) ? preTo : "");
  const [no, setNo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  const from = v.acct(fromId);
  const amt = digits(amount);
  // A number that is not one of your own accounts is looked up by the server when you send.
  const byNo = toId === "__no";
  const to = byNo ? v.byNumber(no) : v.target(toId);
  const why = to ? v.transferBlock(me, from, to, amt) : byNo && from && amt > v.balance(from.id) ? `Insufficient balance. ${from.name} has ${won(v.balance(from.id))}.` : "";

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const dest = to?.id ?? (byNo ? no.trim() : "");
    if (!dest || !from) return toast("Choose a destination.", "error");
    const ok = await act("transfer", [from.id, dest, amt, memo], `Sent ${won(amt)}${to ? ` to ${v.label(to.id)}` : ""}`);
    if (ok === null) return;
    if (to?.group) void navigate({ to: "/group/$id", params: { id: to.group } });
    else void navigate({ to: "/account/$id", params: { id: to && v.acct(to.id)?.owner === me ? to.id : from.id } });
  };

  return (
    <>
      <div className="pagehead">
        <h1 className="page-title">Transfer</h1>
        <p className="muted">Send money from your accounts to your groups, your other accounts, or anyone’s spending account by its number.</p>
      </div>
      <div className="two-col">
        <form className="card form" onSubmit={(ev) => void submit(ev)}>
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
          <Verdict why={why} ok={to ? (isRouter(to) ? `The amount will be split by the rules of ${v.label(to.id)}.` : `You can send to ${v.label(to.id)}.`) : byNo && no.trim() ? "The account number is checked when you send." : null} />
          {!why && to && isRouter(to) && amt > 0 && <SplitPreview v={v} rt={to} amount={amt} salary={false} />}
          <button className="btn primary block" disabled={!!why}><Icon name="arrows" /> Transfer</button>
        </form>
        <RulesCard />
      </div>
    </>
  );
}
