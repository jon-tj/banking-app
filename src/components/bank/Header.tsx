import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { PERSONAS } from "@/lib/bank/core";
import { resetBank, toast, update, useBank } from "@/lib/bank/store";

import { Avatar, Icon, type IconName } from "./ui";

const HOME_PATHS = ["/home", "/account", "/new", "/group", "/setup"];

export function Header() {
  const v = useBank();
  const path = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  const me = v && v.me ? v.user(v.me) : undefined;
  const onHome = HOME_PATHS.some((p) => path.startsWith(p));
  const tab = (to: "/home" | "/transfer" | "/pay" | "/deposit" | "/router", ic: IconName, text: string) => (
    <Link to={to} className={(to === "/home" ? onHome : path.startsWith(to)) ? "active" : ""}>
      <Icon name={ic} /><span>{text}</span>
    </Link>
  );
  const switchable = v ? v.s.users.filter((u) => PERSONAS.some((p) => p.id === u.id) || u.created) : [];

  return (
    <div className="bar">
      <Link className="brand" to={me ? "/home" : "/"}>
        <span className="logo">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5z" /></svg>
        </span>
        FBD Bank
      </Link>
      {v && me && (
        <>
          <nav className="tabs">
            {tab("/home", "home", "Accounts")}
            {tab("/transfer", "arrows", "Transfer")}
            {tab("/pay", "send", "Pay")}
            {tab("/deposit", "download", "Deposit")}
            {tab("/router", "split", "Router")}
          </nav>
          <div className={`who ${open ? "open" : ""}`} ref={ref}>
            <button type="button" className="who-btn" aria-expanded={open} aria-label="User menu" onClick={() => setOpen((o) => !o)}>
              <Avatar v={v} uid={me.id} size="sm" /><span className="who-name">{me.name}</span>
            </button>
            {open && (
              <div className="menu">
                <div className="menu-label">Switch user</div>
                {switchable.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={u.id === me.id ? "cur" : ""}
                    onClick={() => {
                      update((s) => { s.me = u.id; });
                      toast(`Now viewing as ${u.name}`);
                      setOpen(false);
                      if (/^\/(account|group)/.test(path)) void navigate({ to: "/home" });
                    }}
                  >
                    <Avatar v={v} uid={u.id} size="sm" /> {u.name}
                    {u.id === me.id && <Icon name="check" />}
                  </button>
                ))}
                <hr />
                <button type="button" onClick={() => { resetBank(); toast("Demo data reset"); setOpen(false); void navigate({ to: "/home" }); }}>
                  <Icon name="reset" /> Reset demo data
                </button>
                <button type="button" onClick={() => { update((s) => { s.me = null; }); setOpen(false); void navigate({ to: "/" }); }}>
                  <Icon name="out" /> Log out
                </button>
              </div>
            )}
          </div>
        </>
      )}
      {v && !me && <Link className="btn" to="/">Log in</Link>}
    </div>
  );
}
