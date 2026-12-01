import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { BackLink, Icon } from "@/components/bank/ui";
import { TYPES, makeNo, newId } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, update, useAuthed } from "@/lib/bank/store";

export const Route = createFileRoute("/new")({
  head: () => pageHead("Open an account", "Open a spending or savings account at FBD Bank, or set up a group to share money."),
  component: NewAccount,
});

const PLACEHOLDER = { spending: "Everyday", savings: "Holiday" } as const;

function NewAccount() {
  const v = useAuthed();
  const navigate = useNavigate();
  const [type, setType] = useState<"spending" | "savings">("spending");
  const [name, setName] = useState("");
  if (!v) return null;

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const n = name.trim() || PLACEHOLDER[type];
    const id = newId("a");
    update((s) => { s.accounts.push({ id, type, owner: v.me, name: n, no: makeNo(type), created: Date.now() }); });
    toast(`${n} opened`);
    void navigate({ to: "/account/$id", params: { id } });
  };

  return (
    <div className="narrow wider">
      <BackLink to="/home">Accounts</BackLink>
      <h1 className="page-title">Open an account</h1>
      <form className="form" onSubmit={submit}>
        <div className="types">
          {(["spending", "savings"] as const).map((k) => {
            const t = TYPES[k];
            return (
              <label className={`type t-${k}`} key={k}>
                <input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} />
                <span className="type-ic"><Icon name={t.icon} /></span>
                <strong>{t.label}</strong>
                <span className="muted small">{t.blurb}</span>
                <ul>{t.rules?.map((r) => <li key={r}>{r}</li>)}</ul>
              </label>
            );
          })}
          <Link className="type t-owt" to="/setup">
            <span className="type-ic"><Icon name="users" /></span>
            <strong>Sharing with others?</strong>
            <span className="muted small">Shared money lives in a group: a couple’s household, a club or a church fund.</span>
            <span className="hr-cta">Set up a group <Icon name="chevron" /></span>
          </Link>
        </div>
        <div className="card">
          <label className="field"><span>Name</span>
            <input name="name" placeholder={PLACEHOLDER[type]} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <p className="muted small">The account gets a new account number and starts at ₩0.</p>
          <button className="btn primary"><Icon name="plus" /> Open account</button>
        </div>
      </form>
    </div>
  );
}
