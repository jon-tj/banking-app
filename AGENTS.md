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

- All bank data lives in the visitor's browser: `src/lib/bank/store.ts` owns it and pages read it with `useAuthed()` / `useBank()`, which return null on the server. Why: the app is a demo with example users; there is no backend.
- Money rules (splits, who may transfer, pay or deposit) live only in `src/lib/bank/core.ts` and are covered by `src/test/bank-rules.test.ts`. Why: one tested source of truth; pages never re-implement a rule.
- Change state only through `update(fn)` from the store, never by mutating a `View`. Why: `update` clones, saves and re-renders.
- Screens use the ported class-based styles in the `@layer components` block of `src/styles.css` (tokens `--ink`, `--brand`, `--owt`, ...), not ad-hoc Tailwind colors. Why: keeps the demo's look consistent.
