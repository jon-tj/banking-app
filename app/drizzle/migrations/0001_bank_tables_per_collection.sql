CREATE TABLE public.bank_users (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  name text,
  email text,
  hue bigint,
  created boolean,
  salt text,
  hash text,
  fails bigint,
  blocked_until bigint
);
GRANT ALL ON public.bank_users TO service_role;
ALTER TABLE public.bank_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_accounts (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  type text,
  number text,
  name text,
  created bigint,
  owner text,
  group_id text,
  closed boolean
);
CREATE INDEX bank_accounts_owner_idx ON public.bank_accounts (owner);
CREATE INDEX bank_accounts_group_id_idx ON public.bank_accounts (group_id);
GRANT ALL ON public.bank_accounts TO service_role;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_groups (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  name text,
  template text,
  visibility text,
  owner text,
  created bigint,
  dissolved bigint
);
GRANT ALL ON public.bank_groups TO service_role;
ALTER TABLE public.bank_groups ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_memberships (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  group_id text,
  user_id text,
  role text,
  state text,
  invited bigint,
  joined bigint
);
CREATE INDEX bank_memberships_group_id_idx ON public.bank_memberships (group_id);
CREATE INDEX bank_memberships_user_id_idx ON public.bank_memberships (user_id);
GRANT ALL ON public.bank_memberships TO service_role;
ALTER TABLE public.bank_memberships ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_routers (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  number text,
  rest_id text,
  owner text,
  group_id text
);
CREATE INDEX bank_routers_owner_idx ON public.bank_routers (owner);
CREATE INDEX bank_routers_group_id_idx ON public.bank_routers (group_id);
GRANT ALL ON public.bank_routers TO service_role;
ALTER TABLE public.bank_routers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_router_rules (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  router_id text,
  target text,
  mode text,
  value bigint
);
CREATE INDEX bank_router_rules_router_id_idx ON public.bank_router_rules (router_id);
GRANT ALL ON public.bank_router_rules TO service_role;
ALTER TABLE public.bank_router_rules ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_transactions (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  ts bigint,
  type text,
  amount bigint,
  actor text,
  from_id text,
  to_id text,
  payer text,
  payee text,
  reference text,
  memo text,
  via text,
  category text
);
CREATE INDEX bank_transactions_from_id_idx ON public.bank_transactions (from_id);
CREATE INDEX bank_transactions_to_id_idx ON public.bank_transactions (to_id);
CREATE INDEX bank_transactions_actor_idx ON public.bank_transactions (actor);
GRANT ALL ON public.bank_transactions TO service_role;
ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_flags (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  tx_id text,
  reporter text,
  reason text,
  ts bigint,
  state text,
  outcome text
);
CREATE INDEX bank_flags_tx_id_idx ON public.bank_flags (tx_id);
GRANT ALL ON public.bank_flags TO service_role;
ALTER TABLE public.bank_flags ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_flag_notes (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  flag_id text,
  ts bigint,
  by_user text,
  state text,
  outcome text,
  note text
);
CREATE INDEX bank_flag_notes_flag_id_idx ON public.bank_flag_notes (flag_id);
GRANT ALL ON public.bank_flag_notes TO service_role;
ALTER TABLE public.bank_flag_notes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_consents (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  flag_id text,
  subject text,
  admin_id text,
  state text,
  ts bigint,
  expires_at bigint
);
CREATE INDEX bank_consents_subject_idx ON public.bank_consents (subject);
CREATE INDEX bank_consents_flag_id_idx ON public.bank_consents (flag_id);
GRANT ALL ON public.bank_consents TO service_role;
ALTER TABLE public.bank_consents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_audit_log (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  kind text,
  ts bigint,
  actor text,
  text text,
  group_id text,
  subject text,
  flag_id text
);
CREATE INDEX bank_audit_log_group_id_idx ON public.bank_audit_log (group_id);
GRANT ALL ON public.bank_audit_log TO service_role;
ALTER TABLE public.bank_audit_log ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_login_attempts (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  ts bigint,
  email text,
  ok boolean,
  note text
);
GRANT ALL ON public.bank_login_attempts TO service_role;
ALTER TABLE public.bank_login_attempts ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX bank_users_email_idx ON public.bank_users (lower(email));
CREATE UNIQUE INDEX bank_accounts_number_idx ON public.bank_accounts (number);

CREATE TABLE public.bank_version (
  id integer PRIMARY KEY CHECK (id = 1),
  version bigint NOT NULL DEFAULT 0,
  seq bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bank_version TO service_role;
ALTER TABLE public.bank_version ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.bank_state IS 'DEPRECATED: replaced by one table per collection (bank_users, bank_accounts, ...) and bank_version. Kept as a copy of the data from before the change.';

CREATE FUNCTION public.bank_load() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'version', (SELECT version FROM public.bank_version WHERE id = 1),
    'seq', (SELECT seq FROM public.bank_version WHERE id = 1),
    'admins', (SELECT coalesce(jsonb_agg(user_id), '[]'::jsonb) FROM public.bank_roles WHERE role = 'admin'),
    'tables', jsonb_build_object(
      'users', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_users t),
      'accounts', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_accounts t),
      'groups', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_groups t),
      'memberships', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_memberships t),
      'routers', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_routers t),
      'router_rules', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_router_rules t),
      'transactions', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_transactions t),
      'flags', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_flags t),
      'flag_notes', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_flag_notes t),
      'consents', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_consents t),
      'audit_log', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_audit_log t),
      'login_attempts', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_login_attempts t)
    )
  )
$$;

CREATE FUNCTION public.bank_apply(expected bigint, seq_in bigint, changes jsonb) RETURNS boolean
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF expected < 0 THEN
    INSERT INTO public.bank_version (id, version, seq) VALUES (1, 0, seq_in) ON CONFLICT (id) DO NOTHING;
  ELSE
    UPDATE public.bank_version SET version = version + 1, seq = seq_in, updated_at = now() WHERE id = 1 AND version = expected;
  END IF;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  DELETE FROM public.bank_users WHERE id IN (SELECT jsonb_array_elements_text(changes->'users'->'del'));
  INSERT INTO public.bank_users SELECT * FROM jsonb_populate_recordset(NULL::public.bank_users, coalesce(changes->'users'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, name = EXCLUDED.name, email = EXCLUDED.email, hue = EXCLUDED.hue, created = EXCLUDED.created, salt = EXCLUDED.salt, hash = EXCLUDED.hash, fails = EXCLUDED.fails, blocked_until = EXCLUDED.blocked_until;
  DELETE FROM public.bank_accounts WHERE id IN (SELECT jsonb_array_elements_text(changes->'accounts'->'del'));
  INSERT INTO public.bank_accounts SELECT * FROM jsonb_populate_recordset(NULL::public.bank_accounts, coalesce(changes->'accounts'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, type = EXCLUDED.type, number = EXCLUDED.number, name = EXCLUDED.name, created = EXCLUDED.created, owner = EXCLUDED.owner, group_id = EXCLUDED.group_id, closed = EXCLUDED.closed;
  DELETE FROM public.bank_groups WHERE id IN (SELECT jsonb_array_elements_text(changes->'groups'->'del'));
  INSERT INTO public.bank_groups SELECT * FROM jsonb_populate_recordset(NULL::public.bank_groups, coalesce(changes->'groups'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, name = EXCLUDED.name, template = EXCLUDED.template, visibility = EXCLUDED.visibility, owner = EXCLUDED.owner, created = EXCLUDED.created, dissolved = EXCLUDED.dissolved;
  DELETE FROM public.bank_memberships WHERE id IN (SELECT jsonb_array_elements_text(changes->'memberships'->'del'));
  INSERT INTO public.bank_memberships SELECT * FROM jsonb_populate_recordset(NULL::public.bank_memberships, coalesce(changes->'memberships'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, group_id = EXCLUDED.group_id, user_id = EXCLUDED.user_id, role = EXCLUDED.role, state = EXCLUDED.state, invited = EXCLUDED.invited, joined = EXCLUDED.joined;
  DELETE FROM public.bank_routers WHERE id IN (SELECT jsonb_array_elements_text(changes->'routers'->'del'));
  INSERT INTO public.bank_routers SELECT * FROM jsonb_populate_recordset(NULL::public.bank_routers, coalesce(changes->'routers'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, number = EXCLUDED.number, rest_id = EXCLUDED.rest_id, owner = EXCLUDED.owner, group_id = EXCLUDED.group_id;
  DELETE FROM public.bank_router_rules WHERE id IN (SELECT jsonb_array_elements_text(changes->'router_rules'->'del'));
  INSERT INTO public.bank_router_rules SELECT * FROM jsonb_populate_recordset(NULL::public.bank_router_rules, coalesce(changes->'router_rules'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, router_id = EXCLUDED.router_id, target = EXCLUDED.target, mode = EXCLUDED.mode, value = EXCLUDED.value;
  DELETE FROM public.bank_transactions WHERE id IN (SELECT jsonb_array_elements_text(changes->'transactions'->'del'));
  INSERT INTO public.bank_transactions SELECT * FROM jsonb_populate_recordset(NULL::public.bank_transactions, coalesce(changes->'transactions'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, ts = EXCLUDED.ts, type = EXCLUDED.type, amount = EXCLUDED.amount, actor = EXCLUDED.actor, from_id = EXCLUDED.from_id, to_id = EXCLUDED.to_id, payer = EXCLUDED.payer, payee = EXCLUDED.payee, reference = EXCLUDED.reference, memo = EXCLUDED.memo, via = EXCLUDED.via, category = EXCLUDED.category;
  DELETE FROM public.bank_flags WHERE id IN (SELECT jsonb_array_elements_text(changes->'flags'->'del'));
  INSERT INTO public.bank_flags SELECT * FROM jsonb_populate_recordset(NULL::public.bank_flags, coalesce(changes->'flags'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, tx_id = EXCLUDED.tx_id, reporter = EXCLUDED.reporter, reason = EXCLUDED.reason, ts = EXCLUDED.ts, state = EXCLUDED.state, outcome = EXCLUDED.outcome;
  DELETE FROM public.bank_flag_notes WHERE id IN (SELECT jsonb_array_elements_text(changes->'flag_notes'->'del'));
  INSERT INTO public.bank_flag_notes SELECT * FROM jsonb_populate_recordset(NULL::public.bank_flag_notes, coalesce(changes->'flag_notes'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, flag_id = EXCLUDED.flag_id, ts = EXCLUDED.ts, by_user = EXCLUDED.by_user, state = EXCLUDED.state, outcome = EXCLUDED.outcome, note = EXCLUDED.note;
  DELETE FROM public.bank_consents WHERE id IN (SELECT jsonb_array_elements_text(changes->'consents'->'del'));
  INSERT INTO public.bank_consents SELECT * FROM jsonb_populate_recordset(NULL::public.bank_consents, coalesce(changes->'consents'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, flag_id = EXCLUDED.flag_id, subject = EXCLUDED.subject, admin_id = EXCLUDED.admin_id, state = EXCLUDED.state, ts = EXCLUDED.ts, expires_at = EXCLUDED.expires_at;
  DELETE FROM public.bank_audit_log WHERE id IN (SELECT jsonb_array_elements_text(changes->'audit_log'->'del'));
  INSERT INTO public.bank_audit_log SELECT * FROM jsonb_populate_recordset(NULL::public.bank_audit_log, coalesce(changes->'audit_log'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, kind = EXCLUDED.kind, ts = EXCLUDED.ts, actor = EXCLUDED.actor, text = EXCLUDED.text, group_id = EXCLUDED.group_id, subject = EXCLUDED.subject, flag_id = EXCLUDED.flag_id;
  DELETE FROM public.bank_login_attempts WHERE id IN (SELECT jsonb_array_elements_text(changes->'login_attempts'->'del'));
  INSERT INTO public.bank_login_attempts SELECT * FROM jsonb_populate_recordset(NULL::public.bank_login_attempts, coalesce(changes->'login_attempts'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, ts = EXCLUDED.ts, email = EXCLUDED.email, ok = EXCLUDED.ok, note = EXCLUDED.note;
  RETURN true;
END
$$;

REVOKE ALL ON FUNCTION public.bank_load() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bank_apply(bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bank_load() TO service_role;
GRANT EXECUTE ON FUNCTION public.bank_apply(bigint, bigint, jsonb) TO service_role;