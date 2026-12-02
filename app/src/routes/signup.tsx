import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { BackLink } from "@/components/bank/ui";
import { pageHead } from "@/lib/bank/search";
import { toast, useBankState, useSession } from "@/lib/bank/store";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Create a user", "Create a new user for FBD Bank, the demo bank for money you share."),
  component: Signup,
});

function Signup() {
  const { v } = useBankState();
  const session = useSession();
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const loggedIn = !!v?.user(v.me);
  useEffect(() => {
    if (loggedIn) void navigate({ to: "/home", replace: true });
  }, [loggedIn, navigate]);

  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const name = String(f.get("name") ?? "");
    setBusy(true);
    const e = await session.register(name, String(f.get("email") ?? ""), String(f.get("pw") ?? ""));
    setBusy(false);
    setErr(e);
    if (!e) toast(`Welcome, ${name.trim().split(" ")[0] ?? ""}`);
  };

  return (
    <div className="narrow">
      <BackLink to="/">Back</BackLink>
      <h1 className="page-title">Create a user</h1>
      <p className="muted">The money is fictitious. Your password is stored only as a salted hash.</p>
      <form className="card form" onSubmit={(ev) => void submit(ev)} noValidate>
        <label className="field"><span>Full name</span><input name="name" autoComplete="name" required /></label>
        <label className="field"><span>E-mail</span><input name="email" type="email" autoComplete="email" required /></label>
        <label className="field">
          <span>Password</span>
          <input name="pw" type="password" autoComplete="new-password" required />
          <small className="muted">At least 8 characters, with letters and digits.</small>
        </label>
        <p className="form-error" role="alert">{err}</p>
        <button className="btn primary block" disabled={busy}>Create user</button>
      </form>
    </div>
  );
}
