# Hardening migration for the bank tables

One new migration adds foreign keys, value checks and NOT NULL to the `bank_*` tables. No application code changes, and no row is changed or deleted.

## Violation report

Queried against the live tables today (11 users, 20 accounts, 3 groups, 10 memberships, 4 routers, 10 rules, 5 rule versions, 166 transactions, 9 audit entries, 15 login attempts, 19 sessions, 1 role; flags, flag notes and consents are empty).

| Constraint group | Rows that would violate |
| --- | --- |
| The 19 foreign keys first requested | 0 |
| The 4 added foreign keys (`groups.owner`, `flag_notes.by_user`, `audit_log.actor`, `router_versions.rest_id`) | 0 |
| All value checks (type, state, role, mode, scope, visibility, template, category, outcome, kind) | 0 |
| `amount > 0` on transactions | 0 |
| Account has an owner or a group, never both | 0 (15 personal, 5 group, none with both or neither) |
| Account is of type `owt` exactly when it has a group | 0 |
| All NOT NULL columns listed below | 0 |

Values found in the rows, all inside the allowed lists: account type owt/savings/spending; template church/club/couple; visibility members/private; membership role contributor/payer; membership state active or empty; rule mode fixed/pct; version scope all; router scope empty; transaction type deposit/payment/transfer; category empty; audit kind change.

Flags, flag notes and consents hold no rows, so their constraints are checked against the code only: the values listed are exactly the ones `ops.ts` writes.

Nothing has to be cleaned up before the migration.

## Agreed

1. `sessions.user_id` and `roles.user_id` use `ON DELETE CASCADE`, so "Reset the example data" keeps working when it deletes self-registered users. Every other foreign key has the default delete rule.
2. `bank_roles_user_id_fkey` is added `NOT VALID`: existing rows stay unchecked, new and changed rows are checked. The one existing row (admin) does satisfy it today.
3. An account has exactly one of owner and group, and is of type `owt` exactly when it has a group.
4. `router_rules.target`, `transactions.from_id` and `transactions.to_id` get no foreign key, because each can point to an account or a router. The migration says so in a comment.
5. Columns left nullable because the code leaves them empty in normal use: `memberships.state` (empty means active), `routers.scope` (empty means every incoming amount), `users.hash`/`salt`/`created`/`fails`/`blocked_until`, `accounts.closed`, `groups.dissolved`, `audit_log.text`/`subject`/`flag_id`/`group_id`, and every optional transaction field. Value checks still apply to them when filled.

## Steps

1. Re-run every violation query immediately before applying, since rows may have changed, and report any row instead of changing it.
2. Apply the migration below in one transaction. If a row violates a constraint, the whole migration rolls back and I report the row.
3. Confirm in the database that every constraint and index exists, and that `bank_roles_user_id_fkey` is marked not validated.
4. Run the full test suite (108 tests).
5. In the running app, log in and make one deposit to a router, which writes the deposit and its splits (`via`) in one save, and confirm the rows are stored.
6. Replay every migration in order on a fresh, empty local Postgres and confirm it succeeds. If no local Postgres can be started in the sandbox, explain instead how the `NOT VALID` key avoids the failure.
7. Add one rule to `AGENTS.md`: a new allowed value, a new always-filled column or a new reference needs a migration that updates the matching constraint.

## Technical details

### Exact constraints

```sql
-- Foreign keys (all DEFERRABLE INITIALLY DEFERRED, so bank_apply can write rows in any order).
-- bank_router_rules.target, bank_transactions.from_id and bank_transactions.to_id have no
-- foreign key on purpose: each can point to an account or a router.
ALTER TABLE public.bank_accounts
  ADD CONSTRAINT bank_accounts_owner_fkey    FOREIGN KEY (owner)    REFERENCES public.bank_users(id)  DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_accounts_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.bank_groups(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_groups
  ADD CONSTRAINT bank_groups_owner_fkey FOREIGN KEY (owner) REFERENCES public.bank_users(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_memberships
  ADD CONSTRAINT bank_memberships_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.bank_groups(id) DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_memberships_user_id_fkey  FOREIGN KEY (user_id)  REFERENCES public.bank_users(id)  DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_routers
  ADD CONSTRAINT bank_routers_owner_fkey    FOREIGN KEY (owner)    REFERENCES public.bank_users(id)    DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_routers_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.bank_groups(id)   DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_routers_rest_id_fkey  FOREIGN KEY (rest_id)  REFERENCES public.bank_accounts(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_router_rules
  ADD CONSTRAINT bank_router_rules_router_id_fkey FOREIGN KEY (router_id) REFERENCES public.bank_routers(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_router_versions
  ADD CONSTRAINT bank_router_versions_router_id_fkey FOREIGN KEY (router_id) REFERENCES public.bank_routers(id)  DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_router_versions_rest_id_fkey   FOREIGN KEY (rest_id)   REFERENCES public.bank_accounts(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_transactions
  ADD CONSTRAINT bank_transactions_actor_fkey FOREIGN KEY (actor) REFERENCES public.bank_users(id)        DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_transactions_via_fkey   FOREIGN KEY (via)   REFERENCES public.bank_transactions(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_flags
  ADD CONSTRAINT bank_flags_tx_id_fkey    FOREIGN KEY (tx_id)    REFERENCES public.bank_transactions(id) DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_flags_reporter_fkey FOREIGN KEY (reporter) REFERENCES public.bank_users(id)        DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_flag_notes
  ADD CONSTRAINT bank_flag_notes_flag_id_fkey FOREIGN KEY (flag_id) REFERENCES public.bank_flags(id) DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_flag_notes_by_user_fkey FOREIGN KEY (by_user) REFERENCES public.bank_users(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_audit_log
  ADD CONSTRAINT bank_audit_log_actor_fkey FOREIGN KEY (actor) REFERENCES public.bank_users(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_consents
  ADD CONSTRAINT bank_consents_flag_id_fkey  FOREIGN KEY (flag_id)  REFERENCES public.bank_flags(id) DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_consents_subject_fkey  FOREIGN KEY (subject)  REFERENCES public.bank_users(id) DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT bank_consents_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.bank_users(id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.bank_sessions
  ADD CONSTRAINT bank_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.bank_users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;
-- NOT VALID: the first migration inserts the admin role before any user exists, so on an
-- empty database the existing row must not be checked. New and changed rows are checked.
ALTER TABLE public.bank_roles
  ADD CONSTRAINT bank_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.bank_users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED NOT VALID;

-- Indexes on referencing columns that had none
CREATE INDEX bank_routers_rest_id_idx    ON public.bank_routers (rest_id);
CREATE INDEX bank_transactions_via_idx   ON public.bank_transactions (via);
CREATE INDEX bank_flags_reporter_idx     ON public.bank_flags (reporter);
CREATE INDEX bank_consents_admin_id_idx  ON public.bank_consents (admin_id);

-- Allowed values
ALTER TABLE public.bank_accounts
  ADD CONSTRAINT bank_accounts_type_check CHECK (type IN ('spending', 'savings', 'owt')),
  ADD CONSTRAINT bank_accounts_owner_xor_group_check CHECK ((owner IS NULL) <> (group_id IS NULL)),
  ADD CONSTRAINT bank_accounts_owt_is_group_check CHECK ((type = 'owt') = (group_id IS NOT NULL));
ALTER TABLE public.bank_groups
  ADD CONSTRAINT bank_groups_template_check   CHECK (template IN ('couple', 'club', 'church', 'custom')),
  ADD CONSTRAINT bank_groups_visibility_check CHECK (visibility IN ('members', 'private'));
ALTER TABLE public.bank_memberships
  ADD CONSTRAINT bank_memberships_role_check       CHECK (role IN ('payer', 'contributor')),
  ADD CONSTRAINT bank_memberships_state_check      CHECK (state IN ('invited', 'active', 'declined', 'left', 'removed')),
  ADD CONSTRAINT bank_memberships_offer_mode_check CHECK (offer_mode IN ('pct', 'fixed'));
ALTER TABLE public.bank_routers
  ADD CONSTRAINT bank_routers_scope_check CHECK (scope IN ('all', 'salary'));
ALTER TABLE public.bank_router_rules
  ADD CONSTRAINT bank_router_rules_mode_check CHECK (mode IN ('pct', 'fixed'));
ALTER TABLE public.bank_router_versions
  ADD CONSTRAINT bank_router_versions_scope_check CHECK (scope IN ('all', 'salary'));
ALTER TABLE public.bank_transactions
  ADD CONSTRAINT bank_transactions_type_check     CHECK (type IN ('deposit', 'transfer', 'payment')),
  ADD CONSTRAINT bank_transactions_category_check CHECK (category IN ('rent_and_utilities', 'food', 'equipment', 'events', 'transport', 'donation', 'other')),
  ADD CONSTRAINT bank_transactions_amount_check   CHECK (amount > 0);
ALTER TABLE public.bank_flags
  ADD CONSTRAINT bank_flags_state_check   CHECK (state IN ('open', 'review', 'resolved')),
  ADD CONSTRAINT bank_flags_outcome_check CHECK (outcome IN ('confirmed', 'rejected'));
ALTER TABLE public.bank_flag_notes
  ADD CONSTRAINT bank_flag_notes_state_check   CHECK (state IN ('open', 'review', 'resolved')),
  ADD CONSTRAINT bank_flag_notes_outcome_check CHECK (outcome IN ('confirmed', 'rejected'));
ALTER TABLE public.bank_consents
  ADD CONSTRAINT bank_consents_state_check CHECK (state IN ('pending', 'granted', 'denied', 'revoked'));
ALTER TABLE public.bank_audit_log
  ADD CONSTRAINT bank_audit_log_kind_check CHECK (kind IN ('change', 'access'));
-- bank_roles.role already has CHECK (role = 'admin').

-- NOT NULL on columns that are always filled
ALTER TABLE public.bank_users
  ALTER COLUMN name SET NOT NULL, ALTER COLUMN email SET NOT NULL, ALTER COLUMN hue SET NOT NULL;
ALTER TABLE public.bank_accounts
  ALTER COLUMN type SET NOT NULL, ALTER COLUMN number SET NOT NULL, ALTER COLUMN name SET NOT NULL, ALTER COLUMN created SET NOT NULL;
ALTER TABLE public.bank_groups
  ALTER COLUMN name SET NOT NULL, ALTER COLUMN template SET NOT NULL, ALTER COLUMN visibility SET NOT NULL,
  ALTER COLUMN owner SET NOT NULL, ALTER COLUMN created SET NOT NULL;
ALTER TABLE public.bank_memberships
  ALTER COLUMN group_id SET NOT NULL, ALTER COLUMN user_id SET NOT NULL, ALTER COLUMN role SET NOT NULL;
ALTER TABLE public.bank_routers
  ALTER COLUMN number SET NOT NULL, ALTER COLUMN rest_id SET NOT NULL;
ALTER TABLE public.bank_router_rules
  ALTER COLUMN router_id SET NOT NULL, ALTER COLUMN target SET NOT NULL, ALTER COLUMN mode SET NOT NULL, ALTER COLUMN value SET NOT NULL;
ALTER TABLE public.bank_router_versions
  ALTER COLUMN router_id SET NOT NULL, ALTER COLUMN n SET NOT NULL, ALTER COLUMN ts SET NOT NULL,
  ALTER COLUMN rest_id SET NOT NULL, ALTER COLUMN scope SET NOT NULL, ALTER COLUMN rules SET NOT NULL;
ALTER TABLE public.bank_transactions
  ALTER COLUMN ts SET NOT NULL, ALTER COLUMN type SET NOT NULL, ALTER COLUMN amount SET NOT NULL, ALTER COLUMN actor SET NOT NULL;
ALTER TABLE public.bank_flags
  ALTER COLUMN tx_id SET NOT NULL, ALTER COLUMN reporter SET NOT NULL, ALTER COLUMN reason SET NOT NULL,
  ALTER COLUMN ts SET NOT NULL, ALTER COLUMN state SET NOT NULL;
ALTER TABLE public.bank_flag_notes
  ALTER COLUMN flag_id SET NOT NULL, ALTER COLUMN ts SET NOT NULL, ALTER COLUMN by_user SET NOT NULL,
  ALTER COLUMN state SET NOT NULL, ALTER COLUMN note SET NOT NULL;
ALTER TABLE public.bank_consents
  ALTER COLUMN flag_id SET NOT NULL, ALTER COLUMN subject SET NOT NULL, ALTER COLUMN admin_id SET NOT NULL,
  ALTER COLUMN state SET NOT NULL, ALTER COLUMN ts SET NOT NULL;
ALTER TABLE public.bank_audit_log
  ALTER COLUMN kind SET NOT NULL, ALTER COLUMN ts SET NOT NULL, ALTER COLUMN actor SET NOT NULL;
ALTER TABLE public.bank_login_attempts
  ALTER COLUMN ts SET NOT NULL, ALTER COLUMN email SET NOT NULL, ALTER COLUMN ok SET NOT NULL;
```

`id` and `pos` on every table, and all columns of `bank_sessions`, `bank_roles` and `bank_version`, are already NOT NULL.

### Why behaviour stays the same

- `bank_apply` runs as one transaction, and deferred foreign keys are checked at its commit, so its fixed table order (users, accounts, groups, ...) keeps working, including a reset that deletes and rewrites many rows.
- Every allowed-value list matches the type in `core.ts` and the input validation in `registry.ts`/`ops.ts`, so an operation the app accepts today cannot produce a rejected row.
- A club always has at least one budget, so a group router always has a real remainder account; `saveRouter` only accepts an existing account as remainder.
- A CHECK passes on an empty value, so optional columns stay optional.
- Accounts are closed, never deleted, so a rule version's remainder account always exists; every change-log and access-log entry is written with the acting user's id.
- Only `openAccount` (spending or savings, with an owner) and the group paths (`owt`, with a group) create accounts, so the `owt` check matches what the code writes.

### Known side effects

- After a reset, a self-registered user who was deleted loses their session row immediately instead of it lingering until it expires. They were already unable to act.
- From now on a save that would break a constraint fails with a database error rather than storing the row. No current operation does this.
- Replaying on an empty database: the first migration inserts the admin role before any user exists. `NOT VALID` skips the check of rows already present when the key is added, so the replay does not fail there; the admin user is then written by the app's first save. That role row stays unverified until someone runs `VALIDATE CONSTRAINT`, which is not part of this migration.
