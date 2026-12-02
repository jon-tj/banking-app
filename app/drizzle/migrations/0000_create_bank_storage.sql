CREATE TABLE public.bank_state (
  id integer PRIMARY KEY CHECK (id = 1),
  version bigint NOT NULL DEFAULT 0,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bank_state TO service_role;
ALTER TABLE public.bank_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL,
  last_seen bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bank_sessions_user_id_idx ON public.bank_sessions (user_id);
GRANT ALL ON public.bank_sessions TO service_role;
ALTER TABLE public.bank_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bank_roles (
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin')),
  PRIMARY KEY (user_id, role)
);
GRANT ALL ON public.bank_roles TO service_role;
ALTER TABLE public.bank_roles ENABLE ROW LEVEL SECURITY;

INSERT INTO public.bank_roles (user_id, role) VALUES ('admin', 'admin');