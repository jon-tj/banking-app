<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The bank's data lives on the server (Lovable Cloud): `src/lib/bank/bank.server.ts` stores it and `bank.functions.ts` exposes it. Browsers never read the tables directly. Why: the requirements (docs/FRS.md, CR-02) demand server-side authorisation.
- Every change is an operation in `src/lib/bank/ops.ts`, registered with its argument schema in `registry.ts`, and run on the server through `bankOp`. An operation authorises the acting user itself and returns '' or the reason for rejection. Why: screens only hide things; the operation is the security boundary.
- The server sends a user only `project(bank, uid)` (`project.ts`). Anything a user must not see is removed there, not in a component. Why: AC-10.7 and AC-13.6 forbid endpoints that return more.
- Saves go through `mutateBank`, which re-runs the operation when another save got in first. Why: simultaneous requests must not lose updates or overdraw an account (AC-07.10).
- The database holds one table per collection (`bank_users`, `bank_transactions`, ...) plus one-row `bank_version`; `storage.ts` maps rows to the `Bank` object and back (`COLUMNS`), and a save sends only changed rows to the `bank_apply` database function, which writes them and raises the version in one transaction. A new field on a stored type needs a column, a `COLUMNS` entry and the matching line in `bank_apply`. Why: the user asked for per-collection tables with optimistic concurrency; `bank_state` is retired.
- `bankOp` is only `runOp(sessionUser(), parseOp(input), mutateBank)` (`run.ts`); the acting user comes from the session, never from the request. Why: tests drive the same path with an in-memory `Backend`.
- States that depend on time (consent unanswered for 7 days, expired consent, login block, idle session) are computed when read (`consentState`), never by a scheduled job. Why: the requirements say so.
- Members are never deleted from a group: their `state` becomes declined, left or removed; a dissolved group keeps its rows with `dissolved` set and `groupRole` returns null for it. Why: history must stay.
- Sign-in is the app's own (salted hashes, login attempts, 24-hour block, 30-minute idle sessions in `bank_sessions`), not Supabase Auth. Why: FR-02 specifies this behaviour exactly.
- Passwords are hashed only in `passwords.server.ts` (Node scrypt, stored in `hash` as `scrypt$<salt>$<hash>`); `ops.ts`/`core.ts` reach it through `passwords()` from `passwords.ts`, which `bank.server.ts` plugs in by an explicit `setPasswords` call (never a bare side-effect import: the production build drops it) and `src/test/setup.ts` for tests. `login` re-hashes a user still in the old salt+SHA-256 format. Why: hashing must never ship to or run in the browser.
- The `bank_*` tables carry foreign keys (deferred, so `bank_apply` may write in any order), CHECK lists of allowed values and NOT NULL (`0004_harden_bank_tables.sql`). A new allowed value, always-filled column or reference needs a migration updating the matching constraint; `router_rules.target` and `transactions.from_id`/`to_id` stay without foreign keys. Why: they can point to an account or a router, and the database must reject what the rules never write.
- Database functions in `public` are executable by `service_role` only; a migration that adds one must revoke EXECUTE from PUBLIC, anon and authenticated. Why: only the server may call them.
- The Self-test (`selftest.ts`, `selftest.functions.ts`, `/selftest`) creates only `selftest-` ids, removes them in `clean`, and its server functions accept only a check name and request number. Why: it runs on the real database.
- `seed()` = `seedBase()` + the demo's flagged-payment case; "Reset demo data" restores it via `resetKeeping`, leaving `selftest-` rows. Rule tests use `seedBase()`. Why: they assume no flag exists.
- Administrator rights are rows in `bank_roles`, attached to users when the bank is loaded and stripped before saving. Why: roles never live on the user record.
- Money rules live only in `core.ts`/`ops.ts` and each acceptance criterion has a test in `src/test/bank-requirements.test.ts`. Why: one tested source of truth; pages never re-implement a rule.
- A router's percentage rules take their share of the amount received, in rule order, each capped by what is left (`splitPlan`); rules carry no grouping, and a leftover `group` field on stored rules is ignored. Why: the user returned to the documented DR-05 rule after trying remainder-based and grouped splits.
- Rule changes go through `stampVersion` (every save, offered rule and new router adds an immutable version); `routeIn` stamps each split with it (`rv`) and re-splits a share sent to a group router once, never deeper. Why: AC-05.10 and AC-05.12.
- Pages read with `useAuthed()`/`useBank()` and change with `useAct()` from `store.ts`. Why: keeps the cached view in step with the server.
- Screens use the class-based styles in the `@layer components` block of `src/styles.css` (tokens `--ink`, `--brand`, `--owt`, ...), not ad-hoc Tailwind colors. Why: keeps the demo's look consistent.
- `docs/AC_COVERAGE.md` (one row per acceptance criterion) and `docs/ARCHITECTURE.md` (tables, server functions, operations) are updated in the same change as a test, table, constraint, server function or operation. Why: the user asked for them as the record of what is tested and how the app is built.
