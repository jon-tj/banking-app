# Architecture

FBD Bank is a TanStack Start application (React, server-side rendering, server functions). The bank's data is in the Lovable Cloud database (PostgreSQL). Browsers never read or write the tables: every read and every change goes through a server function, which finds out who is asking from the session cookie and then runs the bank's rules.

```text
Browser                         Server (TanStack Start server functions)             Database
-------                         ----------------------------------------             --------
pages  ──useBank/useAuthed──▶   getBank ── sessionUser ── loadBank ── project ─────▶ bank_load()
       ──useAct(name, args)──▶  bankOp  ── sessionUser ── parseOp ── runOp
                                              └─ mutateBank(op) ── changed rows ───▶ bank_apply()
       ◀── project(bank, uid) ──┘                                                    bank_sessions
```

| File (`src/lib/bank/`) | Role |
|---|---|
| `core.ts` | Types, constants, the example data (`seed`), the money rules (`transfer`, `deposit`, `pay`, `splitPlan`, `routeIn`), and `View`, the read-only questions asked of a bank (balances, what may go where, masking, `consentState`). |
| `ops.ts` | Every change to the bank, as a function `(bank, actingUser, …) => ''` or the reason for rejection. Each one authorises the acting user itself. |
| `registry.ts` | The operations a browser may ask for, each with the zod schema of its arguments. |
| `run.ts` | `parseOp` (validate a request) and `runOp` (run it as the session's user through `mutateBank`). |
| `project.ts` | `project(bank, uid)`: the part of the bank one user may see. The only thing sent to a browser. |
| `storage.ts` | Maps the `Bank` object to table rows and back (`COLUMNS`, `toRows`, `fromRows`), computes changed rows, and implements `loadBank` and `mutateBank` on top of a `Backend`. |
| `bank.server.ts` | Server only. The real `Backend` (`bank_load`, `bank_apply`), the sessions, `resetBankData`. |
| `bank.functions.ts` | The server functions. |
| `passwords.ts`, `passwords.server.ts` | Password hashing; the scrypt code is server only. |
| `selftest.ts`, `selftest.functions.ts` | The administrator's Self-test on the real database. |
| `store.ts` | Browser side: `useBank`, `useAuthed`, `useAct`, `useSession`. |

## 1. Versions

From `package.json`, with the version installed at the time of writing:

| Package | Declared | Installed |
|---|---|---|
| `react`, `react-dom` | ^19.2.0 | 19.2.8 |
| `@tanstack/react-start` (TanStack Start) | 1.168.61 | 1.168.61 |
| `@tanstack/react-router` | 1.170.42 | 1.170.42 |
| `zod` | ^4.6.7 | 4.6.7 |
| `@supabase/supabase-js` (Supabase JS) | ^2.119.2 | 2.119.2 |
| `vitest` | ^4.1.12 | 4.1.12 |

## 2. Tables

All tables are in the `public` schema. Migrations are in `drizzle/migrations/` (`0000` to `0004`).

Common to every table:

- Row-level security is enabled and there is no policy. The roles a browser can use (`anon`, `authenticated`) hold the platform's default table privileges, but with no policy every SELECT, INSERT, UPDATE and DELETE by them is denied. Only the server, with the service role (which bypasses row-level security), reaches the tables.
- Times are `bigint` milliseconds since 1970 (as `Date.now()`), except `created_at` and `updated_at`.
- Amounts are `bigint` whole won.
- `id` is `text`. In every collection table `pos integer NOT NULL` keeps the order of the collection inside the `Bank` object.
- Every foreign key is `DEFERRABLE INITIALLY DEFERRED`, so `bank_apply` may write rows in any order within its transaction. Unless stated, the delete rule is the default (NO ACTION).
- "NN" means NOT NULL. A column without NN may be null.

### bank_users

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `name` | text | NN | |
| `email` | text | NN | Stored in lower case |
| `hue` | bigint | NN | Avatar colour |
| `created` | boolean | | True for users who registered (not seeded) |
| `salt` | text | | Old password format only |
| `hash` | text | | `scrypt$<salt>$<hash>`, or the old SHA-256 hash |
| `fails` | bigint | | Consecutive failed logins |
| `blocked_until` | bigint | | End of the login block |

Keys and constraints: `bank_users_pkey (id)`; unique index `bank_users_email_idx` on `lower(email)`.

### bank_accounts

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `type` | text | NN | `spending`, `savings` or `owt` (group account) |
| `number` | text | NN | Account number |
| `name` | text | NN | |
| `created` | bigint | NN | |
| `owner` | text | FK → `bank_users.id` | Personal accounts |
| `group_id` | text | FK → `bank_groups.id` | Group accounts |
| `closed` | boolean | | |

Constraints: `bank_accounts_type_check` (`type IN ('spending','savings','owt')`); `bank_accounts_owner_xor_group_check` (`(owner IS NULL) <> (group_id IS NULL)`); `bank_accounts_owt_is_group_check` (`(type = 'owt') = (group_id IS NOT NULL)`). Indexes: unique `bank_accounts_number_idx (number)`, `bank_accounts_owner_idx`, `bank_accounts_group_id_idx`.

### bank_groups

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `name` | text | NN | |
| `template` | text | NN | `couple`, `club`, `church`, `custom` |
| `visibility` | text | NN | `members`, `private` |
| `owner` | text | NN, FK → `bank_users.id` | |
| `created` | bigint | NN | |
| `dissolved` | bigint | | Time the group was dissolved |

Constraints: `bank_groups_template_check`, `bank_groups_visibility_check`.

### bank_memberships

One row per user per group; the row id is `<group id>/<user id>`. Rows are never deleted when a member leaves: the state changes. The owner has no membership row.

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `group_id` | text | NN, FK → `bank_groups.id` | |
| `user_id` | text | NN, FK → `bank_users.id` | |
| `role` | text | NN | `payer`, `contributor` |
| `state` | text | | `invited`, `active`, `declined`, `left`, `removed`; null is read as active |
| `invited` | bigint | | |
| `joined` | bigint | | |
| `offer_mode` | text | | `pct`, `fixed`: the rule offered with the invitation |
| `offer_value` | bigint | | |

Constraints: `bank_memberships_role_check`, `bank_memberships_state_check`, `bank_memberships_offer_mode_check`. Indexes: `bank_memberships_group_id_idx`, `bank_memberships_user_id_idx`.

### bank_routers

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `number` | text | NN | Router number |
| `rest_id` | text | NN, FK → `bank_accounts.id` | Remainder account |
| `owner` | text | FK → `bank_users.id` | Personal router |
| `group_id` | text | FK → `bank_groups.id` | Group router |
| `scope` | text | | `all`, `salary`; null is read as `all` |

Constraints: `bank_routers_scope_check`. Indexes: `bank_routers_owner_idx`, `bank_routers_group_id_idx`, `bank_routers_rest_id_idx`.

### bank_router_rules

The current rules of a router; the row id is `<router id>/<position>`.

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | Order of the rule |
| `router_id` | text | NN, FK → `bank_routers.id` | |
| `target` | text | NN | An account id or a router id; no foreign key, because it can be either |
| `mode` | text | NN | `pct`, `fixed` |
| `value` | bigint | NN | Percent or won |

Constraints: `bank_router_rules_mode_check`. Index: `bank_router_rules_router_id_idx`.

### bank_router_versions

One immutable row for every save of a router; the row id is `<router id>/<n>`.

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `router_id` | text | NN, FK → `bank_routers.id` | |
| `n` | bigint | NN | Version number, from 1 |
| `ts` | bigint | NN | Time of the save |
| `rest_id` | text | NN, FK → `bank_accounts.id` | Remainder account of that version |
| `scope` | text | NN | `all`, `salary` |
| `rules` | text | NN | The rules of that version, as JSON text |

Constraints: `bank_router_versions_scope_check`. Index: `bank_router_versions_router_id_idx`.

### bank_transactions

The ledger. Balances are not stored; they are the sum of the transactions of an account.

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | `t<seq>` |
| `pos` | integer | NN | |
| `ts` | bigint | NN | |
| `type` | text | NN | `deposit`, `transfer`, `payment` |
| `amount` | bigint | NN | |
| `actor` | text | NN, FK → `bank_users.id` | The user who caused it |
| `from_id` | text | | Account or router id; no foreign key |
| `to_id` | text | | Account or router id; no foreign key |
| `payer` | text | | Sender's name of a deposit |
| `payee` | text | | Payee of a payment |
| `reference` | text | | |
| `memo` | text | | |
| `via` | text | FK → `bank_transactions.id` | The incoming amount that caused this router split |
| `category` | text | | Payments from a group account |
| `salary` | boolean | | Deposit marked as salary |
| `router_version` | bigint | | Version of the router rules a split applied |

Constraints: `bank_transactions_type_check`; `bank_transactions_amount_check` (`amount > 0`); `bank_transactions_category_check` (`rent_and_utilities`, `food`, `equipment`, `events`, `transport`, `donation`, `other`). Indexes: `bank_transactions_actor_idx`, `bank_transactions_from_id_idx`, `bank_transactions_to_id_idx`, `bank_transactions_via_idx`.

### bank_flags

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `tx_id` | text | NN, FK → `bank_transactions.id` | |
| `reporter` | text | NN, FK → `bank_users.id` | |
| `reason` | text | NN | |
| `ts` | bigint | NN | |
| `state` | text | NN | `open`, `review`, `resolved` |
| `outcome` | text | | `confirmed`, `rejected` |

Constraints: `bank_flags_state_check`, `bank_flags_outcome_check`. Indexes: `bank_flags_tx_id_idx`, `bank_flags_reporter_idx`.

### bank_flag_notes

The steps of a flag; the row id is `<flag id>/<position>`.

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `flag_id` | text | NN, FK → `bank_flags.id` | |
| `ts` | bigint | NN | |
| `by_user` | text | NN, FK → `bank_users.id` | |
| `state` | text | NN | `open`, `review`, `resolved` |
| `outcome` | text | | `confirmed`, `rejected` |
| `note` | text | NN | |

Constraints: `bank_flag_notes_state_check`, `bank_flag_notes_outcome_check`. Index: `bank_flag_notes_flag_id_idx`.

### bank_consents

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `flag_id` | text | NN, FK → `bank_flags.id` | |
| `subject` | text | NN, FK → `bank_users.id` | The client asked |
| `admin_id` | text | NN, FK → `bank_users.id` | The administrator asking |
| `state` | text | NN | Stored: `pending`, `granted`, `denied`, `revoked` |
| `ts` | bigint | NN | Time of the request |
| `expires_at` | bigint | | Time of granting + 72 hours |
| `reason` | text | | |

Constraints: `bank_consents_state_check`. Indexes: `bank_consents_flag_id_idx`, `bank_consents_subject_idx`, `bank_consents_admin_id_idx`.

### bank_audit_log

Two collections in one table: the change log (`kind = 'change'`, id `change/<n>`) and the log of every display of unmasked details (`kind = 'access'`, id `access/<n>`).

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `kind` | text | NN | `change`, `access` |
| `ts` | bigint | NN | |
| `actor` | text | NN, FK → `bank_users.id` | The acting user; for `access`, the administrator |
| `text` | text | | `change`: what was done |
| `group_id` | text | | `change`: the group it belongs to, if any |
| `subject` | text | | `access`: the client whose details were shown |
| `flag_id` | text | | `access`: the flag |

Constraints: `bank_audit_log_kind_check`. Index: `bank_audit_log_group_id_idx`.

### bank_login_attempts

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | text | PK | |
| `pos` | integer | NN | |
| `ts` | bigint | NN | |
| `email` | text | NN | As entered, lower case; may be an unknown address |
| `ok` | boolean | NN | |
| `note` | text | | `blocked` for an attempt during a block |

No foreign key: an attempt may name an e-mail address no user has.

### bank_sessions

| Column | Type | | Meaning |
|---|---|---|---|
| `token_hash` | text | PK | SHA-256 of the session token; the token itself is only in the cookie |
| `user_id` | text | NN, FK → `bank_users.id` ON DELETE CASCADE | |
| `last_seen` | bigint | NN | Time of the session's previous request |
| `created_at` | timestamptz | NN, default `now()` | |

Index: `bank_sessions_user_id_idx`. Not part of the `Bank` object; written directly by `bank.server.ts`.

### bank_roles

| Column | Type | | Meaning |
|---|---|---|---|
| `user_id` | text | NN, FK → `bank_users.id` ON DELETE CASCADE | |
| `role` | text | NN | `admin` |

Keys and constraints: `bank_roles_pkey (user_id, role)`; `bank_roles_role_check` (`role = 'admin'`). The foreign key `bank_roles_user_id_fkey` is `NOT VALID`: new rows are checked, the row created by the first migration (before any user existed) is not. Administrator rights are attached to users when the bank is loaded and are never stored on `bank_users`. No operation writes this table.

### bank_version

| Column | Type | | Meaning |
|---|---|---|---|
| `id` | integer | PK | Always 1 (`bank_version_id_check`) |
| `version` | bigint | NN, default 0 | Raised by 1 on every save |
| `seq` | bigint | NN, default 0 | Counter behind transaction ids (`t<seq>`) |
| `updated_at` | timestamptz | NN, default `now()` | |

### bank_state (retired)

`id integer` PK (`id = 1`), `version bigint`, `data jsonb`, `updated_at timestamptz`. The whole bank as one record, from before the per-collection tables. It is read once, by `firstBank()`, only if the new tables are empty; nothing writes it.

### Database functions

Both are `SECURITY INVOKER`, with `search_path = public`. EXECUTE is revoked from `PUBLIC`, `anon` and `authenticated` and granted to `service_role` only (`0003_functions_service_role_only.sql`).

| Function | Result | What it does |
|---|---|---|
| `bank_load()` | `jsonb` | One statement returning `{ version, seq, admins, tables }`: the version row, the ids in `bank_roles` with role `admin`, and every row of the thirteen collection tables. `version` is null when the bank was never stored. |
| `bank_apply(expected bigint, seq_in bigint, changes jsonb)` | `boolean` | Raises the version if it still equals `expected`, then deletes and upserts the rows in `changes`. Returns false, writing nothing, when the version is no longer `expected`. See section 5. |

## 3. Server functions

Declared with `createServerFn` in `bank.functions.ts` and `selftest.functions.ts`. Each identifies the caller with `sessionUser()` (section 6). None takes a user id from the request.

Errors come in two forms:

- **Returned**: the `error` field holds a message for the user; `''` means success. A rejected request changes nothing.
- **Thrown**: input that fails the zod schema, a database failure ("Could not read the bank", "Could not save the bank", "Could not start the session"), or 60 failed save attempts ("The bank is busy. Try again."). The browser shows "Something went wrong. Try again."

`OpResult` is `{ error: string; id: string; bank?: Bank | null }`. `bank`, when present, is `project(bank, uid)` after the change.

| Function | Method | Arguments | Result | Returned errors |
|---|---|---|---|---|
| `getBank` | GET | none | `{ bank: Bank \| null; expired?: true }`: the caller's view, or `null` for a visitor; `expired` when the session just ended for idleness | none |
| `bankOp` | POST | `{ name: string (≤ 40), args: unknown[] (≤ 8) }`, then the operation's own schema (section 4) | `OpResult`; `id` is the id of what was created, else `''` | "Log in first."; "Your session has ended after 30 minutes without activity. Log in again."; the operation's message. Thrown: "Unknown operation", schema failures |
| `bankLogin` | POST | `{ email: string (≤ 200), password: string (≤ 200) }` | `OpResult` with `id` = user id; sets the session cookie | "E-mail or password is incorrect."; "Login is blocked after five failed attempts. You can log in again on <time>."; "Login failed." The attempt is saved in every case |
| `bankRegister` | POST | `{ name: string (≤ 100), email: string (≤ 200), password: string (≤ 200) }` | `OpResult` with `id` = new user id; sets the session cookie | "Enter your name."; "Enter a valid e-mail address."; "A user with this e-mail already exists."; "The password needs at least 8 characters, with letters and digits." |
| `bankLogout` | POST | none | `{ ok: true }`; deletes the session row and the cookie | none |
| `bankDetails` | POST | `{ flag: string (≤ 80), subject: string (≤ 80) }` | `{ error, name, email, bank? }`: the client's unmasked name and e-mail; the display is logged in the same save | "Log in first."; session ended; "Only an administrator can do this."; "No valid consent: the details stay masked."; "Not found." |
| `bankReset` | POST | none | `OpResult`; restores the example data, keeping `selftest-` rows | "Only an administrator can do this." |
| `selfTestBegin` | POST | `{ check: 'transfer' \| 'payment' \| 'crossing' }` | `{ ok: true }`; creates the test users, accounts and money | Thrown: "Only an administrator can do this." |
| `selfTestStep` | POST | `{ check, i: integer 0–19 }` | `{ error: string; retries: number }`: one request of the check, run through `parseOp` and `runOp` as a fixed test user | Thrown: administrator only. `error` is the operation's message |
| `selfTestEnd` | POST | none | `Facts` (`balances`, `transfers`, `payments` of the test accounts); removes the test data in the same save | Thrown: administrator only |
| `selfTestLedger` | POST | none | `Line[]`: the three NFR-02 checks on the whole ledger; reads only | Thrown: administrator only |

## 4. Operations (`registry.ts`)

A browser asks for an operation with `bankOp({ name, args })`. The server:

1. validates `name` and `args` against the schema below (`parseOp`); anything else throws;
2. takes the acting user from the session (`sessionUser`), never from the request;
3. runs the operation on a fresh copy of the bank inside `mutateBank`;
4. on `''`, saves the changed rows and returns `{ error: '', id, bank: project(bank, uid) }`; on a message, saves nothing and returns `{ error: message, id: '' }`.

Shared argument types: `id` = string of 1–80 characters; `text` = string of at most 200; `amount` = integer; `rule` = `{ to: string ≤ 80, mode: 'pct' | 'fixed', value: integer }`; `vis` = `'members' | 'private'`.

Shared messages: **NF** = "Not found." (also the answer for something the user has no access to); **OWNER** = "Only the group’s owner can do this."; **AMOUNT** = "Enter an amount above ₩0, in whole won."; **ADMIN** = "Only an administrator can do this."; **CLOSED** = "This account is closed."; **INSUFFICIENT** = "Insufficient balance. <account> has <balance>."; **NAME** = "Enter a name for the account."

Every operation returns `''` on success. "New id" is the prefix of the id the server generates and returns in `id`.

### Accounts

| Operation | Arguments | New id | Effect | Errors |
|---|---|---|---|---|
| `openAccount` | `['spending' \| 'savings', name: text]` | `a…` | Opens a personal account with a unique number | "Choose spending or savings."; NAME |
| `renameAccount` | `[account: id, name: text]` | | Renames a personal account (its owner) or a group account (the group's owner) | NF; NAME |
| `closeAccount` | `[account: id]` | | Closes the account | NF; "Only an account with a balance of ₩0 can be closed."; "A router rule or remainder points to this account. Change the router first."; "The group number’s rules or remainder point to this account. Change them first."; "A group needs at least one account."; "A transaction on this account has an open dispute flag." |

### Groups

| Operation | Arguments | New id | Effect | Errors |
|---|---|---|---|---|
| `createGroup` | `[{ template: 'couple' \| 'club' \| 'church' \| 'custom', name: text, visibility: vis, partner?: text, share?: integer, budgets?: { name: text, pct: integer }[] (≤ 30) }]` | `g…` | Creates the group, its accounts (`<group id>-<n>`), and for Couple the invitation and router rule, for Club the group router | "Choose a template."; "Choose who sees contributions."; "Give every budget a name."; "The budgets must add up to exactly 100%."; "No registered user has this e-mail address."; "Choose someone else as your partner."; "Choose a share between 1 and 100%." |
| `invite` | `[group: id, email: text, role: text]` | | Invites a registered client as `payer` or `contributor`; a declined, left or removed user is invited again | NF; OWNER; "Choose a role."; "No registered user has this e-mail address."; "This user is already a member or invited." |
| `answerInvite` | `[group: id, accept: boolean, withRule?: boolean]` | | Accepts or declines the caller's invitation; with `withRule`, also adds the offered rule to the caller's router, all or nothing | NF; "This invitation does not offer a rule."; any `addRule` error |
| `removeMember` | `[group: id, user: id]` | | Removes a member, or withdraws an invitation | NF; OWNER; "The owner can’t be removed from the group." |
| `setRole` | `[group: id, user: id, role: text]` | | Changes an active member's role | NF; OWNER |
| `setVisibility` | `[group: id, vis]` | | Changes who sees contributions | NF; OWNER; "Choose who sees contributions." |
| `addGroupAccount` | `[group: id, name: text]` | `a…` | Adds a group account | NF; OWNER; NAME |
| `leaveGroup` | `[group: id]` | | The caller leaves the group | NF; "The owner can’t leave the group." |
| `dissolveGroup` | `[group: id]` | | Closes the group's accounts and marks the group dissolved; pending invitations become removed | NF; OWNER; "Every account of the group must hold ₩0 before the group can be dissolved."; "A transaction on one of the group’s accounts has an open dispute flag." |

### Routers

| Operation | Arguments | New id | Effect | Errors |
|---|---|---|---|---|
| `createRouter` | `[]` | | Creates the caller's personal router (`rt-<user id>`), remainder = their spending account, version 1 | "You already have a router."; "You need a spending account first, to receive what’s left over." |
| `createGroupRouter` | `[group: id]` | | Creates the group's router (`rt-<group id>`) | NF; OWNER; "This group already has a group number." |
| `saveRouter` | `[router: id, rules: rule[] (≤ 50), rest: string ≤ 80, scope?: 'all' \| 'salary']` | | Replaces rules, remainder and scope, and adds a new version | NF; "Only the owner can change the rules."; "A router can have at most 10 rules."; "Choose what the router applies to."; "Only a personal router can be limited to salary."; "Choose an account for every rule."; "Every rule needs a value above zero." (also for a percentage above 100); "A rule points to an account you can’t send to."; "The remainder must go to one of your personal accounts."; "The remainder must go to one of the group’s accounts." |
| `addRule` | `[account: id, 'pct' \| 'fixed', value: amount]` | | Puts a rule to a group account of the caller's group at the top of the caller's router, creating the router if needed | NF; "Choose a share between 1 and 100%."; AMOUNT; "Your router already sends money to this account."; "Your router already has 10 rules, the most a router can have."; any `createRouter` error |

### Money

| Operation | Arguments | New id | Effect | Errors |
|---|---|---|---|---|
| `transfer` | `[from: id, to: id (account id, router id or number), amount, memo: text]` | | Records a transfer; a router as destination splits it in the same save | AMOUNT; "You can only send from your own personal accounts."; "No open account has this number."; "Choose both accounts."; CLOSED; "Choose two different accounts."; "Only members can send to this group number."; "Only members can send money to a group account."; "A router only accepts money from its owner."; "Savings can’t go straight into a group. Move the money to spending first."; "Savings can only go to your own spending or savings accounts, never to a router."; "Savings only accept money from their owner."; "Savings can only be moved to your own accounts."; INSUFFICIENT |
| `deposit` | `[to: id, amount, payer: text, memo: text, salary?: boolean]` | | Records a deposit to the caller's spending account or router; a router splits it | AMOUNT; "Choose where the money lands."; "You can only deposit to your own router."; "Savings can’t receive deposits directly. Deposit to spending or your router instead."; "Group accounts can’t receive deposits directly, so every won can be traced to a member."; "You can only deposit to your own accounts."; NF |
| `pay` | `[from: id, payee: text, reference: text, amount, category: string ≤ 40]` | | Records a payment from the caller's spending account, or from a group account as owner or payer | "Choose an account."; "Enter a payee."; AMOUNT; CLOSED; "Payments can’t be made from savings. Transfer to spending first."; "Only the owner and payers can pay from this group. Ask the owner to make you a payer."; "You can only pay from your own accounts."; INSUFFICIENT; "Choose a category for this payment." |
| `withdraw` | `[from: id, amount]` | | Records a payment to the caller with the reference "cash withdrawal" | AMOUNT; "Choose an account."; "Cash can only be withdrawn from your own spending account."; CLOSED; INSUFFICIENT |

### Flags and consent

| Operation | Arguments | New id | Effect | Errors |
|---|---|---|---|---|
| `flagTx` | `[transaction: id, reason: string ≤ 500]` | `f…` | Opens a flag with the caller as reporter. Allowed for the account's owner, an active member of the group, or an administrator | NF; "Say why this transaction is unauthorised."; "This transaction already has an open flag." |
| `moveFlag` | `[flag: id, 'review' \| 'confirmed' \| 'rejected', note: string ≤ 500]` | | Open → Under review → Resolved, with a note | ADMIN; NF; "Add a note for this step."; "This change of state is not possible." |
| `requestConsent` | `[flag: id, subject: id, reason: string ≤ 500]` | `c…` | Stores a pending consent request | ADMIN; NF; "Consent can only be asked from a client involved in the flag."; "Consent can only be requested while the flag is under review."; "Say why you need to see this client’s details."; "A request for this client is already pending or granted." |
| `decideConsent` | `[consent: id, grant: boolean]` | | The asked client grants (72 hours) or denies | NF (also when it is not the caller's, or no longer pending) |
| `revokeConsent` | `[consent: id]` | | The client revokes a granted consent | NF |

## 5. How a change is made atomic and serialised

Every write to the bank goes through `mutateBank(fn)` in `storage.ts`. There is no other way to change the collection tables.

```text
mutateBank(fn):
  repeat, up to 60 times:
    snapshot = bank_load()                 # all tables and the version, read by one statement
    bank     = fromRows(snapshot)          # a fresh Bank object, private to this attempt
    { save, result } = fn(bank)            # the operation: checks, then changes its copy
    if not save: return result             # rejected: nothing is written
    changes = changedRows(snapshot rows, toRows(bank))
    if bank_apply(snapshot.version, bank.seq, changes): return result
    wait 10 ms + random(0–40 ms × min(attempt, 6))   # someone else saved first: start again
  throw "The bank is busy. Try again."
```

**Atomic.** `bank_apply` is one database function call, so it runs in one transaction. It writes the version row and every changed row of every table, or, on any error (for example a constraint violation), nothing. A transfer to a router and all its splits are rows of the same call, so they are saved together or not at all. A rejected operation never reaches `bank_apply`; its copy of the bank is discarded.

**Serialised.** The first statement of `bank_apply` is:

```sql
UPDATE bank_version SET version = version + 1, seq = seq_in, updated_at = now()
WHERE id = 1 AND version = expected;
```

- If the row's version is no longer `expected`, no row matches, and the function returns false without writing anything.
- Two calls arriving together both try to update the same row. PostgreSQL makes the second wait for the first to commit, then re-checks its `WHERE` against the new version, which no longer matches. So exactly one save succeeds for each version number.
- The loser reloads the bank, which now includes the winner's change, and runs the operation again from the start. The operation's checks (for example the balance) are therefore always made against the state that will be saved. Twenty transfers of ₩1,000 from ₩10,000 are applied one after another; the eleventh sees ₩0 and is rejected.

**What is written.** `changedRows` compares each row, as JSON, with the row that was loaded, and sends only rows that are new or different, plus the ids of rows that are gone. `bank_apply` deletes those ids and upserts the rows (`INSERT … ON CONFLICT (id) DO UPDATE`) for each of the thirteen tables. Foreign keys are deferred, so the order of tables inside the call does not matter; they are checked at commit.

**First start.** With `expected = -1`, `bank_apply` inserts the version row only if it does not exist (`ON CONFLICT DO NOTHING`) and returns false if another request created it first.

**Ids.** Transaction ids are `t<seq>`; `seq` is loaded with the bank and saved with the version, so two saves never produce the same id. Ids of accounts, groups, flags and consents are random, generated by the server before the operation runs.

**Tests.** `runOp` and `bankStore` take the database as a `Backend` parameter. The tests pass an in-memory backend with the same compare-and-set rule; the Self-test page runs the same checks on the real one.

Sessions (`bank_sessions`) are outside this mechanism: each is a single-row insert, update or delete.

## 6. Sessions, lockout, idle limit and consent expiry

None of these uses a scheduled job. Each is a stored time compared with the current time when a request arrives.

### Sessions

- **Start** (`startSession`, after a successful `bankLogin` or `bankRegister`): the server generates 32 random bytes as the token, stores `sha256(token)`, the user id and `last_seen = now` in `bank_sessions`, and sets the cookie `fbd_session` to the token (`HttpOnly`, `Secure`, `SameSite=None`, path `/`, 24 hours).
- **Each request** (`sessionUser`): the server reads the cookie, hashes it, and runs one statement: update `last_seen` to now where `token_hash` matches **and** `last_seen >= now − 30 minutes`. If a row was updated, the request belongs to that row's user.
- **Log-out** (`endSession`): the row and the cookie are deleted. The old token then matches no row.
- The database holds only the hash of the token, so reading the table does not give a usable session.
- A request with no session gets "Log in first." from `bankOp`, and `null` from `getBank`.

### Idle limit (30 minutes, `SESSION_MS`)

If the update above matched no row, the server deletes the session row and the cookie and treats the request as a visitor's. When a row was deleted, the session had expired, and the answer carries that fact: `getBank` returns `expired: true`, and `bankOp` returns "Your session has ended after 30 minutes without activity. Log in again." The limit counts from the session's previous request, because every request moves `last_seen`.

### Passwords

Stored in `bank_users.hash` as `scrypt$<salt>$<hash>`: Node `crypto.scrypt` with N = 16384, r = 8, p = 1, a 16-byte random salt and a 64-byte key (`passwords.server.ts`, server only). A user still stored in the old salted SHA-256 format can log in; on that successful login the password is stored again in the new format and the old salt is removed.

### Lockout (`login` in `ops.ts`)

Every attempt adds a row to `bank_login_attempts` and is saved even when the login fails.

1. If the user has `blocked_until` in the future: rejected with the block message naming that time, whatever the password. The attempt is recorded with the note `blocked`.
2. Wrong password, or unknown e-mail: "E-mail or password is incorrect." in both cases. For a known user, `fails` goes up by one.
3. When `fails` reaches 5: `blocked_until = time of this attempt + 24 hours` (`BLOCK_MS`), `fails` is set back to 0, and the block message is returned.
4. Correct password and no active block: `fails = 0`, `blocked_until` is cleared, a session starts.

A block ends by itself when the time passes: step 1 compares `blocked_until` with the current time on the next attempt. Because step 3 resets `fails`, counting starts from zero after a block.

### Consent expiry

A consent row stores `state`, `ts` (time of the request) and `expires_at`. Two limits are applied when the row is read:

- **Unanswered for 7 days** (`CONSENT_ANSWER_MS`): `consentState(consent, now)` returns `denied` for a row stored as `pending` whose `ts` is more than 7 days ago. The stored row stays `pending`. `project` sends this computed state to the client and the administrator; `decideConsent` uses it, so such a request can no longer be granted; `requestConsent` uses it, so the administrator may ask again.
- **Granted for 72 hours** (`CONSENT_MS`): granting sets `expires_at = now + 72 hours`. `viewDetails`, which `bankDetails` calls on every request for unmasked details, accepts only a consent of this administrator, for this flag and this client, stored as `granted`, with `expires_at` still in the future. Otherwise it answers "No valid consent: the details stay masked."

Each successful `bankDetails` adds an `access` row to `bank_audit_log` in the same save that returns the details.

## 7. What the browser can and cannot access

### Can

- Call the server functions of section 3. They are the only way in.
- Receive `project(bank, uid)` for the logged-in user (from `getBank`, and in the result of a successful change):
  - **A client** gets: their own user record with e-mail; their own personal accounts and router with rule versions; the groups they are an active member of, with those groups' accounts, router, active members, change log, and the transactions on all of these; their own invitations (the group's name, template, visibility and their own membership row with any offered rule); their own flags in full; consent requests addressed to them, with the reason; the log of who saw their details.
  - Around that, only what is needed to label a row: the name of a counterparty (no e-mail), and a counterparty account or router as a stub with its name but without number, balance, rules or creation date.
  - **An administrator** gets every account, group, router, transaction, flag and consent, with every client's name and e-mail masked (`M**** P***`, `m****@example.com`), and the access log. Unmasked details come only from `bankDetails`, one client at a time, under a valid consent.
- Hold the session cookie, without being able to read it from script (`HttpOnly`).

### Cannot

- Read or write any table. Row-level security is on with no policy, so the roles available to a browser are denied every read and write. The bank's pages and `store.ts` never query the database; they only call server functions.
- Call `bank_load` or `bank_apply`: EXECUTE is granted to `service_role` only, and that key exists only on the server.
- Say who it acts for. No server function accepts a user id for the caller; it comes from the session.
- Receive a password hash or salt. `project` builds every user record from `id`, `name`, `email`, `hue` and the `created` and `admin` marks only.
- Receive, as a client:
  - anything about a group they are not an active member of, beyond their own invitation and, for a group that appears as a counterparty in their own history, its name, template and visibility (no owner, members, accounts' numbers or balances);
  - other users' account numbers, balances or routers;
  - in a *private* group, as a contributor: who made another member's contribution (the acting user and source account are removed);
  - who raised a flag on a group's account, or why (other members get the flag's state only);
  - the rule offered to another invited member;
  - former members of a group, unless they own it;
  - login attempts, other users' consents, or the access log of other users.
- Receive, as an administrator: an unmasked name or e-mail of a client without a granted, unexpired consent of that client for that flag.
- Change anything by skipping a screen. A page only hides what a user may not do; the operation checks it again on the server and rejects it.

Rules that decide what a user sees run on the server in `project.ts`. A component never filters out something the user must not see, because by then it would already have been sent.
