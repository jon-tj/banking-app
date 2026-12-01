import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Icon, MoneyInput, TargetOptions, Verdict } from "@/components/bank/ui";
import { digits, isRouter, won, type View } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/pay")({
  validateSearch: strSearch("from"),
  head: () => pageHead("Pay", "Pay someone outside the bank, or withdraw cash, from your spending account or from a group you can pay from."),
  component: PayPage,
});

const PAYEES = ["E-mart", "KEPCO", "Mapo Realty", "Coupang", "Jirisan cabin"];

function PayPage() {
  const v = useAuthed();
  const search = Route.useSearch();
  if (!v) return null;
  return <PayForm key={`${v.me}-${search.from ?? ""}`} v={v} pre={search.from} />;
}

function PayForm({ v, pre }: { v: View; pre: string | undefined }) {
  const navigate = useNavigate();
  const act = useAct();
  const me = v.me;
  const froms = [...v.myPersonal(), ...v.myGroups().flatMap((g) => v.groupAccounts(g.id))];
  const [fromId, setFromId] = useState(pre || froms.find((a) => a.type === "spending")?.id || froms[0]?.id || "");
  const [cash, setCash] = useState(false);
  const [payee, setPayee] = useState("");
  const [ref, setRef] = useState("");
  const [amount, setAmount] = useState("");

  const a = v.acct(fromId);
  const amt = digits(amount);
  const why = v.payBlock(me, a, amt);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!a) return;
    const ok = cash
      ? await act("withdraw", [a.id, amt], `Withdrew ${won(amt)}`)
      : await act("pay", [a.id, payee, ref, amt], `Paid ${won(amt)} to ${payee.trim()}`);
    if (ok === null) return;
    if (a.group) void navigate({ to: "/group/$id", params: { id: a.group } });
    else void navigate({ to: "/account/$id", params: { id: a.id } });
  };

  return (
    <>
      <div className="pagehead"><h1 className="page-title">Pay</h1><p className="muted">Pay someone outside the bank, or withdraw cash. Recorded on your side only.</p></div>
      <div className="two-col">
        <form className="card form" onSubmit={(ev) => void submit(ev)}>
          <div className="seg" role="group" aria-label="Kind of payment" style={{ alignSelf: "flex-start" }}>
            <button type="button" className={cash ? "" : "on"} onClick={() => setCash(false)}>Pay someone</button>
            <button type="button" className={cash ? "on" : ""} onClick={() => setCash(true)}>Withdraw cash</button>
          </div>
          <label className="field"><span>{cash ? "Withdraw from" : "Pay from"}</span>
            <select name="from" value={fromId} onChange={(e) => setFromId(e.target.value)}>
              <TargetOptions v={v} list={froms} block={(x) => (isRouter(x) ? "" : v.payBlock(me, x))} />
            </select>
            <small className="bal-hint">{a ? `Balance ${won(v.balance(a.id))}` : ""}</small>
          </label>
          {cash ? (
            <p className="note" style={{ margin: 0 }}><Icon name="info" /><span>A withdrawal is recorded as a payment to you, {v.user(me)?.name}, with the reference “cash withdrawal”.</span></p>
          ) : (
            <>
              <label className="field"><span>Payee</span>
                <input name="payee" autoComplete="off" placeholder="Name of shop or person" value={payee} onChange={(e) => setPayee(e.target.value)} />
              </label>
              <div className="quickpick">{PAYEES.map((p) => <button key={p} type="button" className="tag" onClick={() => setPayee(p)}>{p}</button>)}</div>
              <label className="field"><span>Reference <span className="muted">(optional)</span></span>
                <input name="ref" maxLength={60} autoComplete="off" value={ref} onChange={(e) => setRef(e.target.value)} />
              </label>
            </>
          )}
          <label className="field"><span>Amount (KRW)</span><MoneyInput value={amount} onChange={setAmount} placeholder="0" /></label>
          <Verdict why={why} ok={a ? `You can ${cash ? "withdraw" : "pay"} from ${v.label(a.id)}.` : null} />
          <button className="btn primary block" disabled={!!why}><Icon name="send" /> {cash ? "Withdraw" : "Pay"}</button>
        </form>
        <aside className="card side rules">
          <h3>Who can pay from what</h3>
          <ul className="checklist">
            <li><Icon name="check" className="ok" /><span>Your spending accounts — only you</span></li>
            <li><Icon name="check" className="ok" /><span>Group accounts — the owner and <em>payers</em></span></li>
            <li><Icon name="x" className="no" /><span>Savings — never; move money to spending first</span></li>
          </ul>
          <p className="muted small">No account can go below ₩0: a payment or withdrawal larger than the balance is rejected.</p>
        </aside>
      </div>
    </>
  );
}
