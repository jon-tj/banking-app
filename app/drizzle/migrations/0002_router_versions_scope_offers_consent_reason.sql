ALTER TABLE public.bank_memberships ADD COLUMN offer_mode text, ADD COLUMN offer_value bigint;
ALTER TABLE public.bank_routers ADD COLUMN scope text;
ALTER TABLE public.bank_transactions ADD COLUMN salary boolean, ADD COLUMN router_version bigint;
ALTER TABLE public.bank_consents ADD COLUMN reason text;

CREATE TABLE public.bank_router_versions (
  id text PRIMARY KEY,
  pos integer NOT NULL,
  router_id text,
  n bigint,
  ts bigint,
  rest_id text,
  scope text,
  rules text
);
CREATE INDEX bank_router_versions_router_id_idx ON public.bank_router_versions (router_id);
GRANT ALL ON public.bank_router_versions TO service_role;
ALTER TABLE public.bank_router_versions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.bank_router_versions (id, pos, router_id, n, ts, rest_id, scope, rules)
SELECT r.id || '/1', 0, r.id, 1, (extract(epoch FROM now()) * 1000)::bigint, r.rest_id, 'all',
  coalesce((SELECT jsonb_agg(jsonb_build_object('to', x.target, 'mode', x.mode, 'value', x.value) ORDER BY x.pos)
            FROM public.bank_router_rules x WHERE x.router_id = r.id), '[]'::jsonb)::text
FROM public.bank_routers r;

CREATE OR REPLACE FUNCTION public.bank_load() RETURNS jsonb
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
      'router_versions', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_router_versions t),
      'transactions', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_transactions t),
      'flags', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_flags t),
      'flag_notes', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_flag_notes t),
      'consents', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_consents t),
      'audit_log', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_audit_log t),
      'login_attempts', (SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM public.bank_login_attempts t)
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.bank_apply(expected bigint, seq_in bigint, changes jsonb) RETURNS boolean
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
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, group_id = EXCLUDED.group_id, user_id = EXCLUDED.user_id, role = EXCLUDED.role, state = EXCLUDED.state, invited = EXCLUDED.invited, joined = EXCLUDED.joined, offer_mode = EXCLUDED.offer_mode, offer_value = EXCLUDED.offer_value;
  DELETE FROM public.bank_routers WHERE id IN (SELECT jsonb_array_elements_text(changes->'routers'->'del'));
  INSERT INTO public.bank_routers SELECT * FROM jsonb_populate_recordset(NULL::public.bank_routers, coalesce(changes->'routers'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, number = EXCLUDED.number, rest_id = EXCLUDED.rest_id, owner = EXCLUDED.owner, group_id = EXCLUDED.group_id, scope = EXCLUDED.scope;
  DELETE FROM public.bank_router_rules WHERE id IN (SELECT jsonb_array_elements_text(changes->'router_rules'->'del'));
  INSERT INTO public.bank_router_rules SELECT * FROM jsonb_populate_recordset(NULL::public.bank_router_rules, coalesce(changes->'router_rules'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, router_id = EXCLUDED.router_id, target = EXCLUDED.target, mode = EXCLUDED.mode, value = EXCLUDED.value;
  DELETE FROM public.bank_router_versions WHERE id IN (SELECT jsonb_array_elements_text(changes->'router_versions'->'del'));
  INSERT INTO public.bank_router_versions SELECT * FROM jsonb_populate_recordset(NULL::public.bank_router_versions, coalesce(changes->'router_versions'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, router_id = EXCLUDED.router_id, n = EXCLUDED.n, ts = EXCLUDED.ts, rest_id = EXCLUDED.rest_id, scope = EXCLUDED.scope, rules = EXCLUDED.rules;
  DELETE FROM public.bank_transactions WHERE id IN (SELECT jsonb_array_elements_text(changes->'transactions'->'del'));
  INSERT INTO public.bank_transactions SELECT * FROM jsonb_populate_recordset(NULL::public.bank_transactions, coalesce(changes->'transactions'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, ts = EXCLUDED.ts, type = EXCLUDED.type, amount = EXCLUDED.amount, actor = EXCLUDED.actor, from_id = EXCLUDED.from_id, to_id = EXCLUDED.to_id, payer = EXCLUDED.payer, payee = EXCLUDED.payee, reference = EXCLUDED.reference, memo = EXCLUDED.memo, via = EXCLUDED.via, category = EXCLUDED.category, salary = EXCLUDED.salary, router_version = EXCLUDED.router_version;
  DELETE FROM public.bank_flags WHERE id IN (SELECT jsonb_array_elements_text(changes->'flags'->'del'));
  INSERT INTO public.bank_flags SELECT * FROM jsonb_populate_recordset(NULL::public.bank_flags, coalesce(changes->'flags'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, tx_id = EXCLUDED.tx_id, reporter = EXCLUDED.reporter, reason = EXCLUDED.reason, ts = EXCLUDED.ts, state = EXCLUDED.state, outcome = EXCLUDED.outcome;
  DELETE FROM public.bank_flag_notes WHERE id IN (SELECT jsonb_array_elements_text(changes->'flag_notes'->'del'));
  INSERT INTO public.bank_flag_notes SELECT * FROM jsonb_populate_recordset(NULL::public.bank_flag_notes, coalesce(changes->'flag_notes'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, flag_id = EXCLUDED.flag_id, ts = EXCLUDED.ts, by_user = EXCLUDED.by_user, state = EXCLUDED.state, outcome = EXCLUDED.outcome, note = EXCLUDED.note;
  DELETE FROM public.bank_consents WHERE id IN (SELECT jsonb_array_elements_text(changes->'consents'->'del'));
  INSERT INTO public.bank_consents SELECT * FROM jsonb_populate_recordset(NULL::public.bank_consents, coalesce(changes->'consents'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, flag_id = EXCLUDED.flag_id, subject = EXCLUDED.subject, admin_id = EXCLUDED.admin_id, state = EXCLUDED.state, ts = EXCLUDED.ts, expires_at = EXCLUDED.expires_at, reason = EXCLUDED.reason;
  DELETE FROM public.bank_audit_log WHERE id IN (SELECT jsonb_array_elements_text(changes->'audit_log'->'del'));
  INSERT INTO public.bank_audit_log SELECT * FROM jsonb_populate_recordset(NULL::public.bank_audit_log, coalesce(changes->'audit_log'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, kind = EXCLUDED.kind, ts = EXCLUDED.ts, actor = EXCLUDED.actor, text = EXCLUDED.text, group_id = EXCLUDED.group_id, subject = EXCLUDED.subject, flag_id = EXCLUDED.flag_id;
  DELETE FROM public.bank_login_attempts WHERE id IN (SELECT jsonb_array_elements_text(changes->'login_attempts'->'del'));
  INSERT INTO public.bank_login_attempts SELECT * FROM jsonb_populate_recordset(NULL::public.bank_login_attempts, coalesce(changes->'login_attempts'->'put', '[]'::jsonb))
    ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, ts = EXCLUDED.ts, email = EXCLUDED.email, ok = EXCLUDED.ok, note = EXCLUDED.note;
  RETURN true;
END
$$;