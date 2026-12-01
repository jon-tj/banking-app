import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { BackLink } from "@/components/bank/ui";
import { newId } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, update, useBank } from "@/lib/bank/store";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Create a user", "Create a new demo user for FBD Bank. Nothing is sent anywhere."),
  component: Signup,
});

function Signup() {
  const v = useBank();
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const loggedIn = !!v && !!v.user(v.me);
  useEffect(() => {
    if (loggedIn) void navigate({ to: "/home", replace: true });
  }, [loggedIn, navigate]);

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!v) return;
    const f = new FormData(ev.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    const pw = String(f.get("pw") ?? "");
    let e = "";
    if (!name) e = "Enter your name.";
    else if (!/^\S+@\S+\.\S+$/.test(email)) e = "Enter a valid e-mail address.";
    else if (v.s.users.some((u) => u.email === email)) e = "A user with this e-mail already exists.";
    else if (pw.length < 8 || !/[a-z]/i.test(pw) || !/\d/.test(pw)) e = "The password needs at least 8 characters, with letters and digits.";
    setErr(e);
    if (e) return;
    const id = newId("u");
    update((s) => {
      s.users.push({ id, name, email, hue: Math.floor(Math.random() * 360), created: true });
      s.me = id;
    });
    toast(`Welcome, ${name.split(" ")[0] ?? name}`);
    void navigate({ to: "/home" });
  };

  return (
    <div className="narrow">
      <BackLink to="/">Back</BackLink>
      <h1 className="page-title">Create a user</h1>
      <p className="muted">Nothing is sent anywhere. The password is only checked against the policy.</p>
      <form className="card form" onSubmit={submit} noValidate>
        <label className="field"><span>Full name</span><input name="name" autoComplete="off" required /></label>
        <label className="field"><span>E-mail</span><input name="email" type="email" autoComplete="off" required /></label>
        <label className="field">
          <span>Password</span>
          <input name="pw" type="password" autoComplete="new-password" required />
          <small className="muted">At least 8 characters, with letters and digits.</small>
        </label>
        <p className="form-error">{err}</p>
        <button className="btn primary block">Create user</button>
      </form>
    </div>
  );
}
