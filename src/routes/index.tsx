import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { Avatar, Icon } from "@/components/bank/ui";
import { PERSONAS } from "@/lib/bank/core";
import { pageHead } from "@/lib/bank/search";
import { toast, update, useBank } from "@/lib/bank/store";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () =>
    pageHead("Banking for money you share", "A household account for two, a club with budgets, a church fund. Route part of every income automatically and always know who sent what."),
  component: Landing,
});

function Landing() {
  const v = useBank();
  const navigate = useNavigate();
  const loggedIn = !!v && !!v.user(v.me);
  useEffect(() => {
    if (loggedIn) void navigate({ to: "/home", replace: true });
  }, [loggedIn, navigate]);

  return (
    <section className="landing">
      <div className="landing-copy">
        <span className="eyebrow"><Icon name="funnel" /> Demo · fictitious money only</span>
        <h1>Banking for money<br />you share.</h1>
        <p className="lead">
          A household account for two, a club with budgets, a church fund. Route part of every income automatically,
          choose who sees what, and always know who sent what.
        </p>
        <div className="row">
          <Link className="btn ghost" to="/signup"><Icon name="plus" /> Create a new user</Link>
        </div>
      </div>
      <div className="personas">
        <p className="muted small">Log in as one of the example users</p>
        {v && !loggedIn && PERSONAS.map((p) => {
          const u = v.user(p.id);
          if (!u) return null;
          return (
            <button key={p.id} type="button" className="persona"
              onClick={() => {
                update((s) => { s.me = p.id; });
                toast(`Logged in as ${u.name}`);
                void navigate({ to: "/home" });
              }}>
              <Avatar v={v} uid={p.id} size="lg" />
              <span><strong>{u.name}</strong><span className="muted small">{p.story}</span></span>
              <Icon name="chevron" className="chev" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
