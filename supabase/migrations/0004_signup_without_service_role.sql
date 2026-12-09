-- Already applied to production Supabase project zljlgqhzxrhwfamsqash.
create or replace function public.signup_account(
  p_name text,
  p_role text,
  p_email text,
  p_phone10 text,
  p_password text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text;
  v_phone text := nullif(regexp_replace(coalesce(p_phone10, ''), '\D', '', 'g'), '');
  v_role text := case when p_role = 'owner' then 'owner' else 'captain' end;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if length(v_name) < 2 or length(coalesce(p_password, '')) < 6 then
    return 'invalid';
  end if;
  if p_email is not null and position('@' in p_email) > 1 then
    v_email := lower(btrim(p_email));
  elsif v_phone is not null and length(v_phone) = 10 then
    v_email := 'cel.' || v_phone || '@phone.reta.completa';
  else
    return 'invalid';
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = v_email)
     or (v_phone is not null and exists (select 1 from public.profiles p where p.phone10 = v_phone))
     or (v_phone is not null and exists (select 1 from auth.users u where u.phone in (v_phone, '52' || v_phone, '+52' || v_phone))) then
    return 'duplicate';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token,
    raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at,
    is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('name', v_name, 'role', v_role, 'phone10', coalesce(v_phone, ''), 'email_verified', true),
    false, now(), now(), false, false
  );

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_id::text, v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now());

  insert into public.profiles (id, role, name, email, phone10)
  values (v_id, v_role, v_name, case when p_email is not null and position('@' in p_email) > 1 then v_email else null end, v_phone)
  on conflict (id) do update set
    role = excluded.role,
    name = excluded.name,
    email = excluded.email,
    phone10 = coalesce(excluded.phone10, public.profiles.phone10);

  return 'ok';
exception when unique_violation then
  return 'duplicate';
end;
$$;

revoke all on function public.signup_account(text, text, text, text, text) from public;
grant execute on function public.signup_account(text, text, text, text, text) to anon, authenticated;
