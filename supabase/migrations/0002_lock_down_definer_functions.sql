-- Supabase default privileges grant EXECUTE on new public functions to anon/authenticated.
-- apply_codi_event and expire_due_claims are server-only (service_role) SECURITY DEFINER functions
-- that mutate payments; they must not be callable via /rest/v1/rpc by the browser.
revoke execute on function public.apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public, anon, authenticated;
revoke execute on function public.expire_due_claims(timestamptz) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.can_see_reservation(uuid) from anon;
revoke execute on function public.current_profile_role() from anon;
grant execute on function public.apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to service_role;
grant execute on function public.expire_due_claims(timestamptz) to service_role;
