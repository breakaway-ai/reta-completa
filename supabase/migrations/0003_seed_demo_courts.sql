-- Canchas de ejemplo para probar el flujo del capitán.
-- El dueño es obligatorio (courts.owner_id). Se crea Lupe en auth.users
-- solo si ese correo no existe; el trigger handle_new_user arma el perfil
-- y aquí lo completamos por si el trigger no copió el celular.
-- Idempotente: se puede correr más de una vez.

alter table courts add column if not exists deposit_cents integer;
alter table courts add column if not exists availability text;

alter table courts drop constraint if exists courts_deposit_positive;
alter table courts
  add constraint courts_deposit_positive
  check (deposit_cents is null or deposit_cents > 0);

do $$
declare
  owner_id uuid := '11111111-1111-4111-8111-111111111111';
  existing uuid;
begin
  select id into existing from auth.users where email = 'lupe@reta.completa' limit 1;
  if existing is null then
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      owner_id,
      'authenticated',
      'authenticated',
      'lupe@reta.completa',
      crypt('reta-demo', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Lupe Canales","role":"owner","phone10":"5522222222"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
    existing := owner_id;
  end if;

  insert into public.profiles (id, role, name, email, phone10)
  values (existing, 'owner', 'Lupe Canales', 'lupe@reta.completa', '5522222222')
  on conflict (id) do update
    set role = excluded.role,
        name = excluded.name,
        email = excluded.email,
        phone10 = excluded.phone10;

  begin
    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    )
    select
      gen_random_uuid(),
      existing,
      jsonb_build_object('sub', existing::text, 'email', 'lupe@reta.completa'),
      'email',
      existing::text,
      now(),
      now(),
      now()
    where not exists (
      select 1 from auth.identities i where i.user_id = existing and i.provider = 'email'
    );
  exception
    when others then
      raise notice 'No se pudo crear la identidad de Lupe: %', sqlerrm;
  end;

  insert into courts (
    id, owner_id, name, venue, sport, hourly_price_cents, deposit_cents, availability, clabe, codi_status, active
  ) values
    ('c1111111-1111-4111-8111-111111111111', existing, 'Fut 7 Dummy 1', 'Dirección dummy, no real', 'futbol', 45000, 15000, 'Próximos 7 días, 8:00–22:00', '012180007171717175', 'active', true),
    ('c2222222-2222-4222-8222-222222222222', existing, 'Fut 7 Dummy 2', 'Dirección dummy, no real', 'futbol', 50000, 15000, 'Próximos 7 días, 8:00–22:00', '014180007272727279', 'active', true),
    ('c3333333-3333-4333-8333-333333333333', existing, 'Fut 7 Dummy 3', 'Dirección dummy, no real', 'futbol', 55000, 18000, 'Próximos 7 días, 9:00–23:00', '021180007373737371', 'active', true),
    ('a6666666-6666-4666-8666-666666666666', existing, 'Fútbol Dummy 1', 'Dirección dummy, no real', 'futbol', 120000, 30000, 'Próximos 7 días, 8:00–22:00', '014180006666666662', 'active', true),
    ('a1111111-1111-4111-8111-111111111111', existing, 'Pádel Dummy 1', 'Dirección dummy, no real', 'padel', 70000, 20000, 'Próximos 7 días, 7:00–22:00', '012180001111111119', 'active', true),
    ('a2222222-2222-4222-8222-222222222222', existing, 'Pádel Dummy 2', 'Dirección dummy, no real', 'padel', 80000, 25000, 'Próximos 7 días, 8:00–23:00', '014027000222222224', 'active', true),
    ('c4444444-4444-4444-8444-444444444444', existing, 'Tenis Dummy 1', 'Dirección dummy, no real', 'tenis', 60000, 18000, 'Próximos 7 días, 7:00–21:00', '072180007474747471', 'active', true),
    ('c5555555-5555-4555-8555-555555555555', existing, 'Básquet Dummy 1', 'Dirección dummy, no real', 'basquet', 90000, 25000, 'Próximos 7 días, 8:00–22:00', '012180007575757579', 'active', true),
    ('c6666666-6666-4666-8666-666666666666', existing, 'Básquet Dummy 2', 'Dirección dummy, no real', 'basquet', 85000, 20000, 'Próximos 7 días, 9:00–22:00', '014027007676767671', 'active', true)
  on conflict (id) do nothing;
end $$;
