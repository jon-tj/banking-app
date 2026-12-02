import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { DEMO_PASSWORD, PERSONAS } from "@/lib/bank/core";
import { BANK_KEY, toast, useBankState, useSession } from "@/lib/bank/store";

import { Avatar, Icon, hueStyle, type IconName } from "./ui";

const HOME_PATHS = ["/home", "/account", "/new", "/group", "/setup"];

export function Header() {
  const { v, loaded } = useBankState();
  const session = useSession();
  const qc = useQueryClient();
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

  // Opening a page is a request of the session: it refreshes the data and the 30-minute limit.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else void qc.invalidateQueries({ queryKey: BANK_KEY });
  }, [path, qc]);

  const me = v ? v.user(v.me) : undefined;
  const admin = !!me?.admin;
  const onHome = HOME_PATHS.some((p) => path.startsWith(p));
  const tab = (to: "/home" | "/transfer" | "/pay" | "/deposit" | "/router" | "/admin" | "/selftest", ic: IconName, text: string) => (
    <Link to={to} className={(to === "/home" ? onHome : path.startsWith(to)) ? "active" : ""}>
      <Icon name={ic} /><span>{text}</span>
    </Link>
  );

  const switchTo = async (p: (typeof PERSONAS)[number]) => {
    setOpen(false);
    await session.logout();
    const err = await session.login(p.email, DEMO_PASSWORD);
    if (err) {
      toast(err, "error");
      void navigate({ to: "/" });
      return;
    }
    toast(`Now viewing as ${p.name}`);
    void navigate({ to: p.id === "admin" ? "/admin" : "/home" });
  };

  return (
    <div className="bar">
      <Link className="brand" to={me ? (admin ? "/admin" : "/home") : "/"}>
        <span className="logo">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5z" /></svg>
        </span>
        FBD Bank
      </Link>
      {v && me && (
        <>
          <nav className="tabs">
            {admin ? <>{tab("/admin", "shield", "Administration")}{tab("/selftest", "check", "Self-test")}</> : (
              <>
                {tab("/home", "home", "Accounts")}
                {tab("/transfer", "arrows", "Transfer")}
                {tab("/pay", "send", "Pay")}
                {tab("/deposit", "download", "Deposit")}
                {tab("/router", "split", "Router")}
              </>
            )}
          </nav>
          <div className={`who ${open ? "open" : ""}`} ref={ref}>
            <button type="button" className="who-btn" aria-expanded={open} aria-label="User menu" onClick={() => setOpen((o) => !o)}>
              <Avatar v={v} uid={me.id} size="sm" /><span className="who-name">{me.name}</span>
            </button>
            {open && (
              <div className="menu">
                {!admin && (
                  <button type="button" onClick={() => { setOpen(false); void navigate({ to: "/reports" }); }}>
                    <Icon name="flag" /> Reports &amp; consent
                  </button>
                )}
                <div className="menu-label">Switch to an example user</div>
                {PERSONAS.map((p) => (
                  <button key={p.id} type="button" className={p.id === me.id ? "cur" : ""} onClick={() => void switchTo(p)}>
                    <span className="avatar sm" style={hueStyle(p.hue)}>{p.name.split(/[\s-]+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span> {p.name}
                    {p.id === me.id && <Icon name="check" />}
                  </button>
                ))}
                <hr />
                {admin && (
                  <button type="button" onClick={() => {
                    setOpen(false);
                    void session.reset().then((err) => toast(err || "Demo data reset", err ? "error" : "success"));
                  }}>
                    <Icon name="reset" /> Reset demo data
                  </button>
                )}
                <button type="button" onClick={() => { setOpen(false); void session.logout().then(() => navigate({ to: "/" })); }}>
                  <Icon name="out" /> Log out
                </button>
              </div>
            )}
          </div>
        </>
      )}
      {loaded && !me && <Link className="btn" to="/">Log in</Link>}
    </div>
  );
}
