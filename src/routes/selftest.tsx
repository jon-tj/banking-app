import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Icon, Missing } from "@/components/bank/ui";
import { pageHead } from "@/lib/bank/search";
import { CHECKS, RUNS, judge, type CheckName, type Line } from "@/lib/bank/selftest";
import { selfTestBegin, selfTestEnd, selfTestLedger, selfTestStep } from "@/lib/bank/selftest.functions";
import { useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/selftest")({
  head: () => pageHead("Self-test", "Checks FBD Bank’s money rules against the real database with test users of its own."),
  component: SelfTestPage,
});

type Key = CheckName | "ledger";
type Row = { state: "idle" | "running" | "pass" | "fail"; ms?: number; retries?: number; lines: Line[] };
const ROWS: { key: Key; id: string; what: string }[] = [
  { key: "transfer", id: "AC-07.10", what: `${RUNS} simultaneous transfers of ₩1,000 from a spending account holding ₩10,000` },
  { key: "payment", id: "AC-09.8", what: `${RUNS} simultaneous payments of ₩1,000 by the owner and a payer from a group account holding ₩10,000` },
  { key: "crossing", id: "Crossing transfers", what: "10 transfers A→B and 10 transfers B→A at the same time" },
  { key: "ledger", id: "NFR-02", what: "Every balance from the ledger, the bank’s total and every router split" },
];
const idle: Record<Key, Row> = { transfer: { state: "idle", lines: [] }, payment: { state: "idle", lines: [] }, crossing: { state: "idle", lines: [] }, ledger: { state: "idle", lines: [] } };
const FAILED = "The check could not be completed.";

function SelfTestPage() {
  const v = useAuthed();
  const begin = useServerFn(selfTestBegin);
  const step = useServerFn(selfTestStep);
  const end = useServerFn(selfTestEnd);
  const ledger = useServerFn(selfTestLedger);
  const [rows, setRows] = useState(idle);
  const [busy, setBusy] = useState(false);
  if (!v) return null;
  if (!v.isAdmin(v.me)) return <Missing />;

  const set = (key: Key, row: Row) => setRows((r) => ({ ...r, [key]: row }));
  const done = (key: Key, lines: Line[], ms: number, retries: number) =>
    set(key, { state: lines.every((l) => l.ok) ? "pass" : "fail", ms, retries, lines });

  const runCheck = async (check: CheckName) => {
    set(check, { state: "running", lines: [] });
    const t0 = performance.now();
    try {
      await begin({ data: { check } });
      let results: { error: string; retries: number }[];
      try {
        // All requests leave together; each is a request of its own to the server.
        results = await Promise.all(Array.from({ length: RUNS }, (_, i) => step({ data: { check, i } })));
      } catch (e) {
        await end(); // the test data is removed even when a request broke
        throw e;
      }
      const ms = performance.now() - t0;
      const f = await end();
      done(check, judge(check, results.map((r) => r.error), f), ms, results.reduce((n, r) => n + r.retries, 0));
    } catch {
      set(check, { state: "fail", ms: performance.now() - t0, lines: [{ ok: false, text: FAILED }] });
    }
  };

  const run = async () => {
    setBusy(true);
    setRows(idle);
    for (const check of CHECKS) await runCheck(check);
    set("ledger", { state: "running", lines: [] });
    const t0 = performance.now();
    try {
      done("ledger", await ledger(), performance.now() - t0, 0);
    } catch {
      set("ledger", { state: "fail", ms: performance.now() - t0, lines: [{ ok: false, text: FAILED }] });
    }
    setBusy(false);
  };

  return (
    <>
      <div className="pagehead">
        <h1 className="page-title">Self-test</h1>
        <p className="muted">Runs against the real database with test users and a test group of its own. They are removed after each check; no other data is changed.</p>
      </div>
      <section className="card">
        <div className="side-head">
          <h3><Icon name="shield" /> Checks</h3>
          <button type="button" className="btn primary" disabled={busy} onClick={() => void run()}>{busy ? "Running…" : "Run self-test"}</button>
        </div>
        <div className="scroll-x">
          <table className="admin-table">
            <thead><tr><th>Check</th><th>Result</th><th className="num">Time</th><th className="num">Retries</th></tr></thead>
            <tbody>
              {ROWS.map(({ key, id, what }) => {
                const r = rows[key];
                return (
                  <tr key={key} data-testid={`check-${key}`}>
                    <td>
                      <strong>{id}</strong><br /><span className="muted small">{what}</span>
                      {r.lines.length > 0 && (
                        <ul className="checklist" style={{ marginTop: 8 }}>
                          {r.lines.map((l, i) => <li key={i}><Icon name={l.ok ? "check" : "x"} className={l.ok ? "ok" : "no"} /><span>{l.text}</span></li>)}
                        </ul>
                      )}
                    </td>
                    <td className="nowrap strong">
                      {r.state === "pass" ? <><Icon name="check" className="ok" /> Pass</>
                        : r.state === "fail" ? <><Icon name="x" className="no" /> Fail</>
                        : r.state === "running" ? "Running…" : <span className="muted">Not run</span>}
                    </td>
                    <td className="num nowrap">{r.ms === undefined ? "—" : `${Math.round(r.ms).toLocaleString("en-US")} ms`}</td>
                    <td className="num">{r.retries === undefined ? "—" : r.retries}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ marginTop: 12 }}>Retries: how often a save was run again because another request had saved first. Time: from creating the test data until the last request answered.</p>
      </section>
    </>
  );
}
