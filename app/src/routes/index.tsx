import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Icon, hueStyle } from "@/components/bank/ui";
import { DEMO_PASSWORD, PERSONAS, initials } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, useBankState, useSession } from "@/lib/bank/store";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () =>
    pageHead("Banking for money you share", "A household account for two, a club with budgets, a church fund. Route part of every income automatically and always know who sent what."),
  component: Landing,
});

function Landing() {
  const { v } = useBankState();
  const session = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const me = v?.user(v.me);
  useEffect(() => {
    if (me) void navigate({ to: me.admin ? "/admin" : "/home", replace: true });
  }, [me, navigate]);

  const logIn = async (e: string, p: string, name?: string) => {
    setBusy(true);
    const problem = await session.login(e, p);
    setBusy(false);
    setErr(problem);
    if (!problem && name) toast(`Logged in as ${name}`);
  };
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    void logIn(email, password);
  };

  return (
    <section className="landing">
      <div className="landing-copy">
        <span className="eyebrow"><Icon name="funnel" /> Demo · fictitious money only</span>
        <h1>Banking for money<br />you share.</h1>
        <p className="lead">
          A household account for two, a club with budgets, a church fund. Route part of every income automatically,
          choose who sees what, and always know who sent what.
        </p>
        <form className="card form" onSubmit={submit} style={{ maxWidth: 420 }}>
          <h2>Log in</h2>
          <label className="field"><span>E-mail</span><input name="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field"><span>Password</span><input name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <p className="form-error" role="alert">{err}</p>
          <button className="btn primary block" disabled={busy}>Log in</button>
          <Link className="btn ghost block" to="/signup"><Icon name="plus" /> Create a new user</Link>
        </form>
      </div>
      <div className="personas">
        <p className="muted small">Or log in as one of the example users (their password is “{DEMO_PASSWORD}”)</p>
        {PERSONAS.map((p) => (
          <button key={p.id} type="button" className="persona" disabled={busy} onClick={() => void logIn(p.email, DEMO_PASSWORD, p.name)}>
            <span className="avatar lg" style={hueStyle(p.hue)}>{initials(p.name)}</span>
            <span><strong>{p.name}</strong><span className="muted small">{p.story}</span></span>
            <Icon name="chevron" className="chev" />
          </button>
        ))}
      </div>
    </section>
  );
}
