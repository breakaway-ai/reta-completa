-- El flujo de la demo corre con la sesión del capitán o del dueño.
-- No abre tablas a anon. apply_codi_event y expire_due_claims siguen
-- cerradas: el cobro visible y el vencimiento propio son funciones nuevas
-- que exigen auth.uid() y solo las puede llamar authenticated.

drop policy if exists profiles_counterparty on profiles;
create policy profiles_counterparty on profiles
  for select to authenticated
  using (
    exists (
      select 1
      from reservations r
      join courts c on c.id = r.court_id
      where (r.captain_id = auth.uid() and c.owner_id = profiles.id)
         or (c.owner_id = auth.uid() and r.captain_id = profiles.id)
    )
  );

create or replace function public.commit_session_diff(p_diff jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_role text;
  row jsonb;
  rid uuid;
  existing reservations%rowtype;
  pay payments%rowtype;
  court_owner uuid;
  cap uuid;
begin
  if uid is null then
    raise exception 'Necesitas entrar para guardar.';
  end if;
  select role into v_role from profiles where id = uid;
  if v_role is null then
    raise exception 'No encontramos tu perfil.';
  end if;
  if jsonb_typeof(p_diff) is distinct from 'object' then
    raise exception 'El cambio no tiene forma válida.';
  end if;
  if jsonb_array_length(coalesce(p_diff -> 'events', '[]'::jsonb)) > 0
     or jsonb_array_length(coalesce(p_diff -> 'applied', '[]'::jsonb)) > 0
     or jsonb_array_length(coalesce(p_diff -> 'penalties', '[]'::jsonb)) > 0 then
    raise exception 'Ese cambio no se guarda desde la sesión.';
  end if;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'profiles', '[]'::jsonb))
  loop
    if (row ->> 'id')::uuid is distinct from uid then
      raise exception 'Solo puedes editar tu perfil.';
    end if;
    update profiles
    set name = case when length(btrim(coalesce(row ->> 'name', ''))) >= 2 then btrim(row ->> 'name') else name end,
        phone10 = case
          when nullif(row ->> 'phone10', '') is null then phone10
          when (row ->> 'phone10') ~ '^[0-9]{10}$' then row ->> 'phone10'
          else phone10
        end,
        clabe = case
          when nullif(row ->> 'clabe', '') is null then clabe
          when (row ->> 'clabe') ~ '^[0-9]{18}$' then row ->> 'clabe'
          else clabe
        end,
        pey_bank_account_id = coalesce(nullif(row ->> 'pey_bank_account_id', ''), pey_bank_account_id),
        codi_status = case
          when row ->> 'codi_status' in ('pending', 'active', 'error') then row ->> 'codi_status'
          else codi_status
        end
    where id = uid;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'players', '[]'::jsonb))
  loop
    if v_role <> 'captain' then
      raise exception 'Solo un capitán registra jugadores.';
    end if;
    if (row ->> 'phone10') !~ '^[0-9]{10}$' or length(btrim(coalesce(row ->> 'name', ''))) < 1 then
      raise exception 'Revisa el nombre y el celular del jugador.';
    end if;
    if exists (select 1 from players where id = (row ->> 'id')::uuid) then
      update players
      set name = btrim(row ->> 'name'), phone10 = row ->> 'phone10'
      where id = (row ->> 'id')::uuid and created_by = uid;
      if not found then
        raise exception 'No puedes editar a ese jugador.';
      end if;
    else
      insert into players (id, name, phone10, created_by, created_at)
      values ((row ->> 'id')::uuid, btrim(row ->> 'name'), row ->> 'phone10', uid, coalesce((row ->> 'created_at')::timestamptz, now()));
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'teams', '[]'::jsonb))
  loop
    if length(btrim(coalesce(row ->> 'name', ''))) < 1 then
      raise exception 'El equipo necesita un nombre.';
    end if;
    if exists (select 1 from teams where id = (row ->> 'id')::uuid) then
      update teams set name = btrim(row ->> 'name')
      where id = (row ->> 'id')::uuid and captain_id = uid;
      if not found then
        raise exception 'No puedes editar ese equipo.';
      end if;
    else
      if v_role <> 'captain' then
        raise exception 'Solo un capitán arma equipos.';
      end if;
      insert into teams (id, name, captain_id, created_at)
      values ((row ->> 'id')::uuid, btrim(row ->> 'name'), uid, coalesce((row ->> 'created_at')::timestamptz, now()));
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'members', '[]'::jsonb))
  loop
    if not exists (select 1 from teams where id = (row ->> 'team_id')::uuid and captain_id = uid) then
      raise exception 'No puedes armar ese equipo.';
    end if;
    if not exists (select 1 from players where id = (row ->> 'player_id')::uuid and created_by = uid) then
      raise exception 'Ese jugador no es de tu equipo.';
    end if;
    insert into team_members (team_id, player_id)
    values ((row ->> 'team_id')::uuid, (row ->> 'player_id')::uuid)
    on conflict do nothing;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'courts', '[]'::jsonb))
  loop
    if v_role <> 'owner' then
      raise exception 'Solo el dueño registra canchas.';
    end if;
    if (row ->> 'clabe') !~ '^[0-9]{18}$' or coalesce((row ->> 'hourly_price_cents')::integer, 0) <= 0 then
      raise exception 'Revisa la CLABE y el precio de la cancha.';
    end if;
    if row ->> 'sport' not in ('futbol', 'padel', 'tenis', 'basquet') then
      raise exception 'Ese deporte no está en la lista.';
    end if;
    if exists (select 1 from courts where id = (row ->> 'id')::uuid) then
      update courts
      set name = btrim(row ->> 'name'),
          venue = coalesce(row ->> 'venue', ''),
          sport = row ->> 'sport',
          hourly_price_cents = (row ->> 'hourly_price_cents')::integer,
          clabe = row ->> 'clabe',
          pey_bank_account_id = nullif(row ->> 'pey_bank_account_id', ''),
          codi_status = case when row ->> 'codi_status' in ('pending', 'active', 'error') then row ->> 'codi_status' else codi_status end,
          active = coalesce((row ->> 'active')::boolean, active)
      where id = (row ->> 'id')::uuid and owner_id = uid;
      if not found then
        raise exception 'No puedes editar esa cancha.';
      end if;
    else
      insert into courts (
        id, owner_id, name, venue, sport, hourly_price_cents, deposit_cents, availability,
        clabe, pey_bank_account_id, codi_status, active, created_at
      ) values (
        (row ->> 'id')::uuid,
        uid,
        btrim(row ->> 'name'),
        coalesce(row ->> 'venue', ''),
        row ->> 'sport',
        (row ->> 'hourly_price_cents')::integer,
        nullif(row ->> 'deposit_cents', '')::integer,
        nullif(row ->> 'availability', ''),
        row ->> 'clabe',
        nullif(row ->> 'pey_bank_account_id', ''),
        case when row ->> 'codi_status' in ('pending', 'active', 'error') then row ->> 'codi_status' else 'pending' end,
        coalesce((row ->> 'active')::boolean, true),
        coalesce((row ->> 'created_at')::timestamptz, now())
      );
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'reservations', '[]'::jsonb))
  loop
    if exists (select 1 from reservations where id = (row ->> 'id')::uuid) then
      select * into existing from reservations where id = (row ->> 'id')::uuid for update;
      select owner_id into court_owner from courts where id = existing.court_id;
      if existing.captain_id is distinct from uid and court_owner is distinct from uid then
        raise exception 'No puedes cambiar esa reta.';
      end if;
      if (row ->> 'captain_id')::uuid is distinct from existing.captain_id
         or (row ->> 'court_id')::uuid is distinct from existing.court_id
         or (row ->> 'team_id')::uuid is distinct from existing.team_id
         or (row ->> 'total_cents')::integer is distinct from existing.total_cents
         or (row ->> 'deposit_cents')::integer is distinct from existing.deposit_cents
         or row ->> 'payment_mode' is distinct from existing.payment_mode
         or (row ->> 'starts_at')::timestamptz is distinct from existing.starts_at
         or (row ->> 'ends_at')::timestamptz is distinct from existing.ends_at
         or (row ->> 'claimed_at')::timestamptz is distinct from existing.claimed_at
         or (row ->> 'claim_expires_at')::timestamptz is distinct from existing.claim_expires_at
         or (row ->> 'confirmed_at')::timestamptz is distinct from existing.confirmed_at
         or (row ->> 'failed_at')::timestamptz is distinct from existing.failed_at then
        raise exception 'Ese dato de la reta no se cambia desde la sesión.';
      end if;
      if row ->> 'status' is distinct from existing.status then
        if not (existing.status = 'draft' and row ->> 'status' = 'cancelled' and existing.captain_id = uid) then
          raise exception 'Ese cambio de estado no está permitido.';
        end if;
        update reservations set status = 'cancelled' where id = existing.id;
      end if;
      if (row ->> 'shares_issued_at')::timestamptz is distinct from existing.shares_issued_at then
        if existing.captain_id is distinct from uid
           or existing.status <> 'claimed'
           or existing.shares_issued_at is not null
           or (row ->> 'shares_issued_at') is null then
          raise exception 'No puedes mover el momento en que se cobraron las partes.';
        end if;
        update reservations set shares_issued_at = (row ->> 'shares_issued_at')::timestamptz where id = existing.id;
      end if;
    else
      if v_role <> 'captain' or (row ->> 'status') is distinct from 'draft' then
        raise exception 'La reta nueva tiene que nacer como borrador del capitán.';
      end if;
      if not exists (select 1 from teams where id = (row ->> 'team_id')::uuid and captain_id = uid) then
        raise exception 'El equipo no es tuyo.';
      end if;
      if not exists (select 1 from courts where id = (row ->> 'court_id')::uuid and active) then
        raise exception 'Esa cancha no está disponible.';
      end if;
      insert into reservations (
        id, team_id, court_id, captain_id, starts_at, ends_at, total_cents, deposit_cents,
        player_count, payment_mode, status, claim_expires_at, claimed_at, confirmed_at,
        failed_at, shares_issued_at, created_at
      ) values (
        (row ->> 'id')::uuid,
        (row ->> 'team_id')::uuid,
        (row ->> 'court_id')::uuid,
        uid,
        (row ->> 'starts_at')::timestamptz,
        (row ->> 'ends_at')::timestamptz,
        (row ->> 'total_cents')::integer,
        (row ->> 'deposit_cents')::integer,
        (row ->> 'player_count')::integer,
        case when row ->> 'payment_mode' = 'direct' then 'direct' else 'captain' end,
        'draft',
        null, null, null, null, null,
        coalesce((row ->> 'created_at')::timestamptz, now())
      );
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'payments', '[]'::jsonb))
  loop
    rid := (row ->> 'reservation_id')::uuid;
    select r.captain_id, c.owner_id into cap, court_owner
    from reservations r
    join courts c on c.id = r.court_id
    where r.id = rid;
    if cap is null or (cap is distinct from uid and court_owner is distinct from uid) then
      raise exception 'No puedes mover ese cobro.';
    end if;
    if exists (select 1 from payments where id = (row ->> 'id')::uuid) then
      select * into pay from payments where id = (row ->> 'id')::uuid for update;
      if pay.reservation_id is distinct from rid
         or pay.kind is distinct from row ->> 'kind'
         or pay.player_id is distinct from nullif(row ->> 'player_id', '')::uuid
         or pay.amount_cents is distinct from (row ->> 'amount_cents')::integer
         or pay.payee is distinct from row ->> 'payee'
         or pay.payer_clabe is distinct from nullif(row ->> 'payer_clabe', '')
         or pay.tracking_key is distinct from nullif(row ->> 'tracking_key', '')
         or pay.date_paid is distinct from nullif(row ->> 'date_paid', '')::timestamptz
         or row ->> 'status' in ('paid', 'covered', 'refund_due') then
        raise exception 'Ese cobro no se puede alterar así.';
      end if;
      if row ->> 'status' not in ('pending', 'sent', 'expired') or pay.status not in ('pending', 'sent', 'expired') then
        raise exception 'Ese estado de cobro no se cambia desde la sesión.';
      end if;
      update payments
      set status = row ->> 'status',
          charge_cents = (row ->> 'charge_cents')::integer,
          num_ref = row ->> 'num_ref',
          concept = row ->> 'concept',
          pey_transaction_id = nullif(row ->> 'pey_transaction_id', ''),
          pey_codi_id = nullif(row ->> 'pey_codi_id', ''),
          pey_qr_id = nullif(row ->> 'pey_qr_id', ''),
          qr_string = nullif(row ->> 'qr_string', ''),
          qr_image = nullif(row ->> 'qr_image', ''),
          bank_account_id = nullif(row ->> 'bank_account_id', ''),
          charge_expires_at = nullif(row ->> 'charge_expires_at', '')::timestamptz,
          attempt = coalesce((row ->> 'attempt')::integer, attempt)
      where id = pay.id;
    else
      if cap is distinct from uid then
        raise exception 'Solo el capitán crea cobros.';
      end if;
      if row ->> 'kind' = 'deposit' then
        if row ->> 'status' is distinct from 'pending'
           or nullif(row ->> 'player_id', '') is not null
           or not exists (
             select 1 from reservations r
             where r.id = rid and r.captain_id = uid and r.status = 'draft' and r.deposit_cents = (row ->> 'amount_cents')::integer
           ) then
          raise exception 'El apartado no cuadra con la reta.';
        end if;
      elsif row ->> 'kind' = 'share' then
        if row ->> 'status' not in ('pending', 'covered')
           or not exists (select 1 from reservations r where r.id = rid and r.captain_id = uid and r.status = 'claimed') then
          raise exception 'La parte no cuadra con la reta.';
        end if;
        if row ->> 'status' = 'covered' and not exists (
          select 1
          from players pl
          join profiles pr on pr.id = uid
          where pl.id = (row ->> 'player_id')::uuid and pl.phone10 = pr.phone10
        ) then
          raise exception 'Solo la parte del propio capitán puede quedar cubierta.';
        end if;
      else
        raise exception 'Ese tipo de cobro no existe.';
      end if;
      insert into payments (
        id, reservation_id, player_id, kind, amount_cents, charge_cents, status, payee,
        num_ref, concept, pey_transaction_id, pey_codi_id, pey_qr_id, qr_string, qr_image,
        bank_account_id, payer_clabe, tracking_key, date_paid, charge_expires_at, attempt, created_at
      ) values (
        (row ->> 'id')::uuid,
        rid,
        nullif(row ->> 'player_id', '')::uuid,
        row ->> 'kind',
        (row ->> 'amount_cents')::integer,
        (row ->> 'charge_cents')::integer,
        row ->> 'status',
        case when row ->> 'payee' = 'captain' then 'captain' else 'owner' end,
        row ->> 'num_ref',
        row ->> 'concept',
        null, null, null, null, null,
        nullif(row ->> 'bank_account_id', ''),
        null, null, null, null,
        0,
        coalesce((row ->> 'created_at')::timestamptz, now())
      );
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'attempts', '[]'::jsonb))
  loop
    select r.captain_id, c.owner_id into cap, court_owner
    from payments p
    join reservations r on r.id = p.reservation_id
    join courts c on c.id = r.court_id
    where p.id = (row ->> 'payment_id')::uuid;
    if cap is null or (cap is distinct from uid and court_owner is distinct from uid) then
      raise exception 'No puedes registrar ese intento de cobro.';
    end if;
    insert into charge_attempts (id, payment_id, transaction_id, qr_id, num_ref, expires_at, created_at)
    values (
      (row ->> 'id')::uuid,
      (row ->> 'payment_id')::uuid,
      nullif(row ->> 'transaction_id', ''),
      nullif(row ->> 'qr_id', ''),
      row ->> 'num_ref',
      nullif(row ->> 'expires_at', '')::timestamptz,
      coalesce((row ->> 'created_at')::timestamptz, now())
    )
    on conflict (id) do nothing;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'payouts', '[]'::jsonb))
  loop
    select r.captain_id, c.owner_id into cap, court_owner
    from reservations r
    join courts c on c.id = r.court_id
    where r.id = (row ->> 'reservation_id')::uuid;
    if cap is null or (cap is distinct from uid and court_owner is distinct from uid) then
      raise exception 'No puedes registrar ese pago al dueño.';
    end if;
    if not exists (select 1 from owner_payouts where reservation_id = (row ->> 'reservation_id')::uuid) then
      raise exception 'El pago al dueño lo crea el cierre de la reta.';
    end if;
    if row ->> 'status' is distinct from 'paid' then
      raise exception 'Solo se puede marcar el pago al dueño como recibido.';
    end if;
    update owner_payouts
    set status = 'paid', paid_at = coalesce(paid_at, now())
    where reservation_id = (row ->> 'reservation_id')::uuid and status = 'pending';
    if not found and not exists (
      select 1 from owner_payouts
      where reservation_id = (row ->> 'reservation_id')::uuid and status = 'paid'
    ) then
      raise exception 'Ese pago al dueño ya no está pendiente.';
    end if;
  end loop;

  for row in select value from jsonb_array_elements(coalesce(p_diff -> 'notices', '[]'::jsonb))
  loop
    rid := (row ->> 'reservation_id')::uuid;
    select r.captain_id, c.owner_id into cap, court_owner
    from reservations r
    join courts c on c.id = r.court_id
    where r.id = rid;
    if cap is null or (cap is distinct from uid and court_owner is distinct from uid) then
      raise exception 'No puedes dejar ese aviso.';
    end if;
    if row ->> 'audience' not in ('captain', 'player', 'owner')
       or row ->> 'channel' not in ('in_app', 'whatsapp')
       or length(coalesce(row ->> 'body', '')) < 1
       or length(row ->> 'body') > 4000 then
      raise exception 'Ese aviso no es válido.';
    end if;
    insert into notices (id, reservation_id, kind, audience, phone10, channel, body, created_at)
    values (
      case
        when row ->> 'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (row ->> 'id')::uuid
        else gen_random_uuid()
      end,
      rid,
      left(row ->> 'kind', 80),
      row ->> 'audience',
      nullif(row ->> 'phone10', ''),
      row ->> 'channel',
      row ->> 'body',
      coalesce((row ->> 'created_at')::timestamptz, now())
    )
    on conflict (reservation_id, kind, channel, phone10) do nothing;
  end loop;
end;
$$;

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
  if v_payment is null or (v_captain is distinct from uid and v_owner is distinct from uid) then
    raise exception 'No puedes marcar ese pago.';
  end if;
  return apply_codi_event(
    p_webhook_id,
    p_type,
    p_transaction_id,
    p_qr_id,
    p_payment_id,
    p_amount_cents,
    p_payer_clabe,
    p_tracking_key,
    p_date_paid,
    p_payload,
    now(),
    least(greatest(coalesce(p_claim_seconds, 3600), 60), 7200)
  );
end;
$$;

create or replace function public.expire_my_due_claims()
returns table (reservation_id uuid)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Necesitas entrar para vencer apartados.';
  end if;
  return query
  with doomed as (
    update reservations r
    set status = 'failed', failed_at = now()
    where r.status = 'claimed'
      and r.claim_expires_at is not null
      and r.claim_expires_at <= now()
      and (
        r.captain_id = uid
        or exists (select 1 from courts c where c.id = r.court_id and c.owner_id = uid)
      )
    returning r.id, r.deposit_cents
  ),
  pen as (
    insert into penalties (reservation_id, amount_cents, created_at)
    select id, deposit_cents, now() from doomed
    on conflict (reservation_id) do nothing
    returning penalties.reservation_id
  ),
  refunds as (
    update payments
    set status = 'refund_due'
    where payments.reservation_id in (select id from doomed)
      and kind = 'share'
      and status = 'paid'
    returning payments.reservation_id
  )
  select doomed.id as reservation_id
  from doomed
  where exists (select 1 from pen)
     or exists (select 1 from refunds)
     or doomed.id is not null;
end;
$$;

revoke all on function public.commit_session_diff(jsonb) from public, anon, authenticated;
revoke all on function public.apply_visible_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.expire_my_due_claims() from public, anon, authenticated;
grant execute on function public.commit_session_diff(jsonb) to authenticated;
grant execute on function public.apply_visible_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to authenticated;
grant execute on function public.expire_my_due_claims() to authenticated;
