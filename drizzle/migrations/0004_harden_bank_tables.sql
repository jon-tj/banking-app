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