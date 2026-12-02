import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Icon, MoneyInput, SplitPreview, TargetOptions, Verdict } from "@/components/bank/ui";
import { digits, isRouter, won, type Target, type View } from "@/lib/bank/core";
import { pageHead, strSearch } from "@/lib/bank/search";
import { useAct, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/deposit")({
  validateSearch: strSearch("to"),
  head: () => pageHead("Deposit", "Simulate money arriving from outside the bank, like a salary or a cash deposit."),
  component: DepositPage,
});

function DepositPage() {
  const v = useAuthed();
  const search = Route.useSearch();
  if (!v) return null;
  return <DepositForm key={`${v.me}-${search.to ?? ""}`} v={v} pre={search.to} />;
}

function DepositForm({ v, pre }: { v: View; pre: string | undefined }) {
  const navigate = useNavigate();
  const act = useAct();
  const me = v.me;
  const rt = v.routerOf(me);
  const tos: Target[] = [...(rt ? [rt] : []), ...v.myPersonal()];
  const [toId, setToId] = useState(pre || (rt ? rt.id : tos.find((a) => !v.depositBlock(me, a))?.id) || "");
  const [payer, setPayer] = useState("Hanbit Design");
  const [memo, setMemo] = useState("Salary");
  const [amount, setAmount] = useState("3,000,000");
  const [salary, setSalary] = useState(false); // ticking it is the client's own choice (AC-05.11)

  const t = v.target(toId);
  const toRouter = isRouter(t);
  const why = v.depositBlock(me, t);
  const amt = digits(amount);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!t) return;
    const ok = await act("deposit", [t.id, amt, payer, memo, salary], toRouter ? `${won(amt)} received and split by your router` : `${won(amt)} deposited`);
    if (ok === null) return;
    if (toRouter) void navigate({ to: "/router" });
    else void navigate({ to: "/account/$id", params: { id: t.id } });
  };

  return (
    <>
      <div className="pagehead"><h1 className="page-title">Deposit</h1><p className="muted">Simulate money arriving from outside the bank, like a salary or a cash deposit.</p></div>
      <div className="two-col">
        <form className="card form" onSubmit={(ev) => void submit(ev)}>
          <label className="field"><span>Deposit to</span>
            <select name="to" value={toId} onChange={(e) => setToId(e.target.value)}>
              <TargetOptions v={v} list={tos} block={(x) => v.depositBlock(me, x)} />
            </select>
          </label>
          <label className="field"><span>Sent by</span><input name="payer" autoComplete="off" value={payer} onChange={(e) => setPayer(e.target.value)} /></label>
          <label className="field"><span>Message <span className="muted">(optional)</span></span>
            <input name="memo" maxLength={60} autoComplete="off" value={memo} onChange={(e) => setMemo(e.target.value)} />
          </label>
          <label className="field"><span>Amount (KRW)</span>
            <MoneyInput value={amount} onChange={setAmount} />
            <small className="muted">Any amount above ₩0, in whole won.</small>
          </label>
          <label className="switch">
            <input type="checkbox" name="salary" checked={salary} onChange={(e) => setSalary(e.target.checked)} /><span /> This is my salary
          </label>
          <Verdict why={why} ok={!toRouter ? "Deposits to spending accounts are allowed."
            : rt?.scope === "salary" && !salary ? "Your router splits salary only: this deposit goes entirely to the remainder account."
            : "The deposit will be split by your router."} />
          <button className="btn primary block" disabled={!!why}><Icon name="download" /> Deposit</button>
        </form>
        <aside className="card side">
          {toRouter && rt ? (
            <>
              <h3><Icon name="split" /> How it will be split</h3>
              <SplitPreview v={v} rt={rt} amount={amt} salary={salary} />
              <Link className="btn block" to="/router">Edit router rules</Link>
            </>
          ) : (
            <>
              <h3>Where can deposits go?</h3>
              <ul className="checklist">
                <li><Icon name="check" className="ok" /><span>Your spending accounts</span></li>
                <li><Icon name="check" className="ok" /><span>Your router’s virtual number</span></li>
                <li><Icon name="x" className="no" /><span>Savings</span></li>
                <li><Icon name="x" className="no" /><span>Group accounts</span></li>
              </ul>
              <p className="muted small">Savings and group accounts are only filled by transfers, so every won in a group can be traced to a member.</p>
              {!rt && <Link className="btn block" to="/router"><Icon name="split" /> Set up a router</Link>}
            </>
          )}
        </aside>
      </div>
    </>
  );
}
