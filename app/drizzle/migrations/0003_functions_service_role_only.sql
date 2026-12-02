-- Database functions may be run by the app's server only.
REVOKE EXECUTE ON FUNCTION public.bank_load() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bank_apply(bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.bank_load() TO service_role;
GRANT EXECUTE ON FUNCTION public.bank_apply(bigint, bigint, jsonb) TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;