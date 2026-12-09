-- Nueve canchas dummy activas. Las que ya tienen retas no se borran:
-- se apagan para que no salgan en la lista.

alter table courts add column if not exists label text;

do $$
declare
  owner uuid;
begin
  select owner_id into owner from courts where owner_id is not null limit 1;
  if owner is null then
    select id into owner from profiles limit 1;
  end if;
  if owner is null then
    raise notice 'No hay dueño para sembrar canchas.';
    return;
  end if;

  update courts set active = false
  where id not in (
    'a1111111-1111-4111-8111-111111111111',
    'a2222222-2222-4222-8222-222222222222',
    'a6666666-6666-4666-8666-666666666666',
    'c1111111-1111-4111-8111-111111111111',
    'c2222222-2222-4222-8222-222222222222',
    'c3333333-3333-4333-8333-333333333333',
    'c4444444-4444-4444-8444-444444444444',
    'c5555555-5555-4555-8555-555555555555',
    'c6666666-6666-4666-8666-666666666666'
  );

  insert into courts (
    id, owner_id, name, venue, sport, label, hourly_price_cents, deposit_cents, availability,
    opens_hour, closes_hour, clabe, codi_status, active
  ) values
    ('c1111111-1111-4111-8111-111111111111', owner, 'Fut 7 Dummy 1', 'Dirección dummy, no real', 'futbol', 'FUT 7', 45000, 15000, 'Próximos 7 días, 8:00–22:00', 8, 22, '012180007171717175', 'active', true),
    ('c2222222-2222-4222-8222-222222222222', owner, 'Fut 7 Dummy 2', 'Dirección dummy, no real', 'futbol', 'FUT 7', 50000, 15000, 'Próximos 7 días, 8:00–22:00', 8, 22, '014180007272727279', 'active', true),
    ('c3333333-3333-4333-8333-333333333333', owner, 'Fut 7 Dummy 3', 'Dirección dummy, no real', 'futbol', 'FUT 7', 55000, 18000, 'Próximos 7 días, 9:00–23:00', 9, 23, '021180007373737371', 'active', true),
    ('a6666666-6666-4666-8666-666666666666', owner, 'Fútbol Dummy 1', 'Dirección dummy, no real', 'futbol', 'FÚTBOL', 120000, 30000, 'Próximos 7 días, 8:00–22:00', 8, 22, '014180006666666662', 'active', true),
    ('a1111111-1111-4111-8111-111111111111', owner, 'Pádel Dummy 1', 'Dirección dummy, no real', 'padel', 'PÁDEL', 70000, 20000, 'Próximos 7 días, 7:00–22:00', 7, 22, '012180001111111119', 'active', true),
    ('a2222222-2222-4222-8222-222222222222', owner, 'Pádel Dummy 2', 'Dirección dummy, no real', 'padel', 'PÁDEL', 80000, 25000, 'Próximos 7 días, 8:00–23:00', 8, 23, '014027000222222224', 'active', true),
    ('c4444444-4444-4444-8444-444444444444', owner, 'Tenis Dummy 1', 'Dirección dummy, no real', 'tenis', 'TENIS', 60000, 18000, 'Próximos 7 días, 7:00–21:00', 7, 21, '072180007474747471', 'active', true),
    ('c5555555-5555-4555-8555-555555555555', owner, 'Básquet Dummy 1', 'Dirección dummy, no real', 'basquet', 'BÁSQUET', 90000, 25000, 'Próximos 7 días, 8:00–22:00', 8, 22, '012180007575757579', 'active', true),
    ('c6666666-6666-4666-8666-666666666666', owner, 'Básquet Dummy 2', 'Dirección dummy, no real', 'basquet', 'BÁSQUET', 85000, 20000, 'Próximos 7 días, 9:00–22:00', 9, 22, '014027007676767671', 'active', true)
  on conflict (id) do update set
    name = excluded.name,
    venue = excluded.venue,
    sport = excluded.sport,
    label = excluded.label,
    hourly_price_cents = excluded.hourly_price_cents,
    deposit_cents = excluded.deposit_cents,
    availability = excluded.availability,
    opens_hour = excluded.opens_hour,
    closes_hour = excluded.closes_hour,
    active = true;
end $$;
