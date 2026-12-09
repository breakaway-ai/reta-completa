-- Una sola cuenta. El capitán es de cada reta, no del perfil.
-- Quien juega ve la reta si su correo o su celular coincide con el jugador.

alter table players add column if not exists email text;

alter table courts add column if not exists opens_hour smallint not null default 7;
alter table courts add column if not exists closes_hour smallint not null default 22;

alter table courts drop constraint if exists courts_hours;
alter table courts
  add constraint courts_hours check (opens_hour >= 0 and opens_hour < closes_hour and closes_hour <= 24);

update profiles set role = 'captain' where role is distinct from 'captain';

update courts set opens_hour = 8, closes_hour = 23 where id = 'a3333333-3333-4333-8333-333333333333';
update courts set opens_hour = 7, closes_hour = 21 where id = 'a5555555-5555-4555-8555-555555555555';
update courts set opens_hour = 8, closes_hour = 22 where id = 'a6666666-6666-4666-8666-666666666666';

create or replace function current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when exists (select 1 from profiles where id = auth.uid()) then 'captain' else null end;
$$;

create or replace function can_see_reservation(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from reservations r
    where r.id = rid
      and (
        r.captain_id = auth.uid()
        or exists (
          select 1 from courts c
          where c.id = r.court_id and c.owner_id = auth.uid()
        )
        or exists (
          select 1
          from team_members tm
          join players pl on pl.id = tm.player_id
          join profiles me on me.id = auth.uid()
          where tm.team_id = r.team_id
            and (
              (me.phone10 is not null and pl.phone10 = me.phone10)
              or (me.email is not null and pl.email is not null and lower(pl.email) = lower(me.email))
            )
        )
      )
  );
$$;

drop policy if exists reservations_player on reservations;
create policy reservations_player on reservations
  for select to authenticated
  using (can_see_reservation(id));

drop policy if exists teams_player_read on teams;
create policy teams_player_read on teams
  for select to authenticated
  using (exists (
    select 1 from reservations r
    where r.team_id = teams.id and can_see_reservation(r.id)
  ));

drop policy if exists members_player_read on team_members;
create policy members_player_read on team_members
  for select to authenticated
  using (exists (
    select 1 from reservations r
    where r.team_id = team_members.team_id and can_see_reservation(r.id)
  ));

drop policy if exists players_match_me on players;
create policy players_match_me on players
  for select to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1 from profiles me
      where me.id = auth.uid()
        and (
          (me.phone10 is not null and me.phone10 = players.phone10)
          or (me.email is not null and players.email is not null and lower(me.email) = lower(players.email))
        )
    )
  );

create or replace function public.set_player_emails(p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  row jsonb;
  next_email text;
begin
  if uid is null then
    raise exception 'Necesitas entrar.';
  end if;
  for row in select value from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    next_email := nullif(lower(btrim(coalesce(row ->> 'email', ''))), '');
    if next_email is not null and position('@' in next_email) < 2 then
      raise exception 'Ese correo de jugador no sirve.';
    end if;
    update players
    set email = next_email
    where id = (row ->> 'id')::uuid and created_by = uid;
  end loop;
end;
$$;

revoke all on function public.set_player_emails(jsonb) from public, anon, authenticated;
grant execute on function public.set_player_emails(jsonb) to authenticated;

create or replace function public.apply_visible_codi_event(
  p_webhook_id text,
  p_type text,
  p_transaction_id text,
  p_qr_id text,
  p_payment_id uuid,
  p_amount_cents integer,
  p_payer_clabe text,
  p_tracking_key text,
  p_date_paid timestamptz,
  p_payload jsonb,
  p_now timestamptz,
  p_claim_seconds integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_payment uuid;
  v_captain uuid;
  v_owner uuid;
  v_player boolean;
begin
  if uid is null then
    raise exception 'Necesitas entrar para simular el pago.';
  end if;
  select p.id, r.captain_id, c.owner_id
    into v_payment, v_captain, v_owner
  from payments p
  join reservations r on r.id = p.reservation_id
  join courts c on c.id = r.court_id
  where (p_payment_id is not null and p.id = p_payment_id)
     or (p_transaction_id is not null and p.pey_transaction_id = p_transaction_id)
     or (p_qr_id is not null and p.pey_qr_id = p_qr_id)
     or p.id in (
       select a.payment_id from charge_attempts a
       where (p_transaction_id is not null and a.transaction_id = p_transaction_id)
          or (p_qr_id is not null and a.qr_id = p_qr_id)
     )
  limit 1;
  select exists (
    select 1
    from payments p
    join players pl on pl.id = p.player_id
    join profiles me on me.id = uid
    where p.id = v_payment
      and (
        (me.phone10 is not null and pl.phone10 = me.phone10)
        or (me.email is not null and pl.email is not null and lower(pl.email) = lower(me.email))
      )
  ) into v_player;
  if v_payment is null or (v_captain is distinct from uid and v_owner is distinct from uid and not v_player) then
    raise exception 'No puedes marcar ese pago.';
  end if;
  return apply_codi_event(
    p_webhook_id, p_type, p_transaction_id, p_qr_id, p_payment_id,
    p_amount_cents, p_payer_clabe, p_tracking_key, p_date_paid, p_payload,
    now(),
    least(greatest(coalesce(p_claim_seconds, 3600), 60), 7200)
  );
end;
$$;

revoke all on function public.apply_visible_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public, anon;
grant execute on function public.apply_visible_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to authenticated;
