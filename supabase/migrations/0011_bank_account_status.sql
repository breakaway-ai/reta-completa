-- El webhook bank.account.updated no trae sesión. Solo marca activa
-- la cuenta cuyo id de pey ya está guardado, y solo si el secreto cuadra.

create or replace function public.mark_bank_account_active(p_secret text, p_bank_account_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_updated integer := 0;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_bank_account_id is null or length(p_bank_account_id) < 8 then
    raise exception 'Falta la cuenta.';
  end if;
  update profiles
  set codi_status = 'active'
  where pey_bank_account_id = p_bank_account_id
    and codi_status is distinct from 'active';
  get diagnostics v_updated = row_count;
  v_count := v_count + v_updated;
  update courts
  set codi_status = 'active'
  where pey_bank_account_id = p_bank_account_id
    and codi_status is distinct from 'active';
  get diagnostics v_updated = row_count;
  return v_count + v_updated;
end;
$$;

revoke all on function public.mark_bank_account_active(text, text) from public;
grant execute on function public.mark_bank_account_active(text, text) to anon, authenticated;
