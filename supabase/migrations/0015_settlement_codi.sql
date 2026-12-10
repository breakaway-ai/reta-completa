-- Cobro CoDi final del capitán al dueño y montos correctos cuando la cuenta del capitán aún no recibe.

alter table public.payments drop constraint if exists payments_kind_check;
alter table public.payments add constraint payments_kind_check check (kind in ('deposit', 'share', 'settlement'));

create or replace function public.owner_settlement_cents(p_reservation_id uuid)
returns integer
language plpgsql
stable
set search_path = public
as $$
declare
  v_res reservations%rowtype;
  v_captain profiles%rowtype;
  v_others integer;
  v_people integer;
  v_base integer;
  v_extra integer;
  v_player_sum integer;
  v_captain_share integer;
  v_friends_to_owner boolean;
begin
  select * into v_res from reservations where id = p_reservation_id;
  if v_res.id is null then
    return 0;
  end if;
  select * into v_captain from profiles where id = v_res.captain_id;
  select count(*) into v_others
  from team_members tm
  join players pl on pl.id = tm.player_id
  where tm.team_id = v_res.team_id
    and (v_captain.phone10 is null or pl.phone10 is distinct from v_captain.phone10);
  v_people := v_others + 1;
  v_base := v_res.total_cents / v_people;
  v_extra := v_res.total_cents % v_people;
  v_player_sum := v_base * v_others + least(v_extra, v_others);
  v_captain_share := v_res.total_cents - v_player_sum;
  v_friends_to_owner := v_res.payment_mode = 'direct' or coalesce(v_captain.codi_status, 'pending') is distinct from 'active';
  if v_friends_to_owner then
    return greatest(0, v_captain_share - v_res.deposit_cents);
  end if;
  return v_res.total_cents - v_res.deposit_cents;
end;
$$;

revoke all on function public.owner_settlement_cents(uuid) from public;
grant execute on function public.owner_settlement_cents(uuid) to service_role, authenticated, anon;

create or replace function public.charge_context(p_secret text, p_reservation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res reservations%rowtype;
  v_team text;
  v_captain profiles%rowtype;
  v_owner profiles%rowtype;
  v_court courts%rowtype;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select * into v_res from reservations where id = p_reservation_id;
  if v_res.id is null then
    raise exception 'No encontramos la reta.';
  end if;
  select name into v_team from teams where id = v_res.team_id;
  select * into v_captain from profiles where id = v_res.captain_id;
  select * into v_court from courts where id = v_res.court_id;
  select * into v_owner from profiles where id = v_court.owner_id;
  return jsonb_build_object(
    'reservation', jsonb_build_object(
      'id', v_res.id,
      'status', v_res.status,
      'totalCents', v_res.total_cents,
      'depositCents', v_res.deposit_cents,
      'paymentMode', v_res.payment_mode,
      'playerCount', v_res.player_count,
      'startsAt', v_res.starts_at,
      'sharesIssuedAt', v_res.shares_issued_at,
      'captainId', v_res.captain_id,
      'teamId', v_res.team_id,
      'courtId', v_res.court_id
    ),
    'teamName', coalesce(v_team, 'Reta'),
    'captain', jsonb_build_object(
      'id', v_captain.id,
      'name', v_captain.name,
      'phone10', v_captain.phone10,
      'peyBankAccountId', v_captain.pey_bank_account_id,
      'codiStatus', coalesce(v_captain.codi_status, 'pending')
    ),
    'owner', jsonb_build_object(
      'id', v_owner.id,
      'name', v_owner.name,
      'phone10', v_owner.phone10
    ),
    'court', jsonb_build_object(
      'id', v_court.id,
      'name', v_court.name,
      'clabe', v_court.clabe,
      'peyBankAccountId', v_court.pey_bank_account_id
    ),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pl.id,
        'name', pl.name,
        'phone10', pl.phone10,
        'email', pl.email
      ) order by pl.created_at, pl.id)
      from team_members tm
      join players pl on pl.id = tm.player_id
      where tm.team_id = v_res.team_id
    ), '[]'::jsonb),
    'shares', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'playerId', p.player_id,
        'status', p.status,
        'amountCents', p.amount_cents,
        'chargeCents', p.charge_cents,
        'numRef', p.num_ref,
        'concept', p.concept,
        'bankAccountId', p.bank_account_id,
        'peyTransactionId', p.pey_transaction_id,
        'peyQrId', p.pey_qr_id
      ) order by p.created_at, p.id)
      from payments p
      where p.reservation_id = v_res.id and p.kind = 'share'
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'playerId', p.player_id,
        'kind', p.kind,
        'status', p.status,
        'amountCents', p.amount_cents,
        'attempt', p.attempt,
        'peyTransactionId', p.pey_transaction_id
      ))
      from payments p
      where p.reservation_id = v_res.id
    ), '[]'::jsonb)
  );
end;
$$;

update public.owner_payouts op
set amount_cents = public.owner_settlement_cents(op.reservation_id),
    status = case
      when public.owner_settlement_cents(op.reservation_id) <= 0 then 'not_required'
      else op.status
    end
where op.status = 'pending';

-- apply_codi_event: montos de cierre y pagos settlement
create or replace function apply_codi_event(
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
  v_inserted text;
  v_tx text;
  v_payment_id uuid;
  v_payment payments%rowtype;
  v_res reservations%rowtype;
  v_open integer;
  v_team text;
  v_clabe text;
  v_settlement integer;
begin
  insert into webhook_events (webhook_id, transaction_id, type, payload, created_at)
  values (p_webhook_id, p_transaction_id, p_type, p_payload, p_now)
  on conflict (webhook_id) do nothing
  returning webhook_id into v_inserted;
  if v_inserted is null then
    return jsonb_build_object('result', 'duplicate');
  end if;

  if p_type not in ('codi.pn.payment_received', 'codi.qr.payment_received') then
    update webhook_events set note = 'ignored' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'ignored');
  end if;

  if p_transaction_id is not null then
    insert into applied_transactions (transaction_id, webhook_id, created_at)
    values (p_transaction_id, p_webhook_id, p_now)
    on conflict (transaction_id) do nothing
    returning transaction_id into v_tx;
    if v_tx is null then
      update webhook_events set note = 'duplicate' where webhook_id = p_webhook_id;
      return jsonb_build_object('result', 'duplicate');
    end if;
  end if;

  select p.id into v_payment_id
  from payments p
  where (p_transaction_id is not null and p.pey_transaction_id = p_transaction_id)
     or (p_qr_id is not null and p.pey_qr_id = p_qr_id)
     or (p_payment_id is not null and p.id = p_payment_id)
     or p.id in (
       select a.payment_id from charge_attempts a
       where (p_transaction_id is not null and a.transaction_id = p_transaction_id)
          or (p_qr_id is not null and a.qr_id = p_qr_id)
     )
  order by p.created_at, p.id
  limit 1;

  if v_payment_id is null then
    update webhook_events set note = 'unknown_charge' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'unknown_charge');
  end if;

  select * into v_payment from payments where id = v_payment_id for update;
  if p_transaction_id is not null then
    update applied_transactions set payment_id = v_payment.id where transaction_id = p_transaction_id;
  end if;

  if p_amount_cents is null or p_amount_cents < v_payment.charge_cents then
    update webhook_events set note = 'amount_mismatch' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'amount_mismatch');
  end if;

  select * into v_res from reservations where id = v_payment.reservation_id for update;

  if v_payment.status in ('paid', 'covered', 'refund_due') then
    update webhook_events set note = 'extra_payment' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'extra_payment', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
  end if;

  if v_res.status = 'claimed' and v_res.claim_expires_at is not null and v_res.claim_expires_at <= p_now then
    update reservations set status = 'failed', failed_at = p_now
    where id = v_res.id and status = 'claimed';
    insert into penalties (reservation_id, amount_cents, created_at)
    values (v_res.id, v_res.deposit_cents, p_now)
    on conflict (reservation_id) do nothing;
    update payments set status = 'refund_due'
    where reservation_id = v_res.id and kind = 'share' and status = 'paid';
    v_res.status := 'failed';
  end if;

  if v_res.status in ('failed', 'cancelled') then
    update payments set
      status = case when kind = 'share' then 'refund_due' else 'paid' end,
      payer_clabe = coalesce(p_payer_clabe, payer_clabe),
      tracking_key = coalesce(p_tracking_key, tracking_key),
      date_paid = coalesce(p_date_paid, p_now)
    where id = v_payment.id and status in ('pending', 'sent', 'expired');
    update webhook_events set note = 'late_refund' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'late_refund', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
  end if;

  update payments set
    status = 'paid',
    payer_clabe = coalesce(p_payer_clabe, payer_clabe),
    tracking_key = coalesce(p_tracking_key, tracking_key),
    date_paid = coalesce(p_date_paid, p_now)
  where id = v_payment.id and status in ('pending', 'sent', 'expired');
  if not found then
    update webhook_events set note = 'extra_payment' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'extra_payment', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
  end if;

  if v_payment.kind = 'deposit' and v_res.status = 'draft' then
    update reservations set
      status = 'claimed',
      claimed_at = p_now,
      claim_expires_at = p_now + make_interval(secs => p_claim_seconds)
    where id = v_res.id and status = 'draft';
    update webhook_events set note = 'deposit_claimed' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'deposit_claimed', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
  end if;

  if v_payment.kind = 'share' and v_res.status = 'claimed' then
    select count(*) into v_open
    from payments
    where reservation_id = v_res.id
      and kind = 'share'
      and status not in ('paid', 'covered');
    if v_open = 0 and v_res.claim_expires_at > p_now then
      update reservations set status = 'confirmed', confirmed_at = p_now
      where id = v_res.id and status = 'claimed' and claim_expires_at > p_now;
      if found then
        select t.name, c.clabe into v_team, v_clabe
        from reservations r
        join teams t on t.id = r.team_id
        join courts c on c.id = r.court_id
        where r.id = v_res.id;
        v_settlement := public.owner_settlement_cents(v_res.id);
        insert into owner_payouts (reservation_id, amount_cents, reference, payee_clabe, status, created_at)
        values (
          v_res.id,
          v_settlement,
          v_team,
          v_clabe,
          case when v_settlement <= 0 then 'not_required' else 'pending' end,
          p_now
        )
        on conflict (reservation_id) do update set amount_cents = excluded.amount_cents;
        update webhook_events set note = 'confirmed' where webhook_id = p_webhook_id;
        return jsonb_build_object('result', 'confirmed', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
      end if;
    end if;
  end if;

  if v_payment.kind = 'settlement' and v_res.status = 'confirmed' then
    update owner_payouts
    set status = 'paid', paid_at = p_now
    where reservation_id = v_res.id and status = 'pending';
    update webhook_events set note = 'settlement_paid' where webhook_id = p_webhook_id;
    return jsonb_build_object('result', 'settlement_paid', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
  end if;

  update webhook_events set note = 'paid' where webhook_id = p_webhook_id;
  return jsonb_build_object('result', 'paid', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
end;
$$;

revoke all on function apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public;
grant execute on function apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to service_role;


create or replace function public.insert_settlement_payment(
  p_secret text,
  p_reservation_id uuid,
  p_row jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res reservations%rowtype;
  v_amount integer;
  v_existing payments%rowtype;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select * into v_res from reservations where id = p_reservation_id for update;
  if v_res.id is null or v_res.status <> 'confirmed' then
    raise exception 'La reta no está confirmada.';
  end if;
  select * into v_existing
  from payments
  where reservation_id = p_reservation_id and kind = 'settlement'
  order by created_at, id
  limit 1;
  if v_existing.id is not null then
    return jsonb_build_object(
      'id', v_existing.id,
      'status', v_existing.status,
      'amountCents', v_existing.amount_cents
    );
  end if;
  v_amount := public.owner_settlement_cents(p_reservation_id);
  if v_amount <= 0 then
    update owner_payouts
    set amount_cents = 0,
        status = 'not_required'
    where reservation_id = p_reservation_id and status = 'pending';
    return jsonb_build_object('skipped', true, 'amountCents', 0);
  end if;
  update owner_payouts
  set amount_cents = v_amount
  where reservation_id = p_reservation_id and status = 'pending';
  insert into payments (
    id, reservation_id, player_id, kind, amount_cents, charge_cents, status, payee,
    num_ref, concept, bank_account_id, attempt, created_at
  ) values (
    (p_row ->> 'id')::uuid,
    p_reservation_id,
    null,
    'settlement',
    v_amount,
    (p_row ->> 'chargeCents')::integer,
    'pending',
    'owner',
    p_row ->> 'numRef',
    p_row ->> 'concept',
    nullif(p_row ->> 'bankAccountId', ''),
    0,
    now()
  );
  return jsonb_build_object(
    'id', (p_row ->> 'id')::uuid,
    'status', 'pending',
    'amountCents', v_amount
  );
exception
  when unique_violation then
    select * into v_existing
    from payments
    where reservation_id = p_reservation_id and kind = 'settlement'
    order by created_at, id
    limit 1;
    return jsonb_build_object(
      'id', v_existing.id,
      'status', v_existing.status,
      'amountCents', v_existing.amount_cents
    );
end;
$$;

revoke all on function public.insert_settlement_payment(text, uuid, jsonb) from public;
grant execute on function public.insert_settlement_payment(text, uuid, jsonb) to anon, authenticated, service_role;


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
        if existing.shares_issued_at is not null then
          null;
        elsif existing.captain_id is distinct from uid
           or existing.status <> 'claimed'
           or (row ->> 'shares_issued_at') is null then
          raise exception 'No puedes mover el momento en que se cobraron las partes.';
        else
          update reservations set shares_issued_at = (row ->> 'shares_issued_at')::timestamptz where id = existing.id;
        end if;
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
      elsif row ->> 'kind' = 'settlement' then
        if row ->> 'status' is distinct from 'pending'
           or nullif(row ->> 'player_id', '') is not null
           or row ->> 'payee' is distinct from 'owner'
           or not exists (
             select 1 from reservations r
             where r.id = rid and r.captain_id = uid and r.status = 'confirmed'
           )
           or (row ->> 'amount_cents')::integer is distinct from public.owner_settlement_cents(rid) then
          raise exception 'El cierre no cuadra con la reta.';
        end if;
        if exists (select 1 from payments where reservation_id = rid and kind = 'settlement') then
          raise exception 'El cierre ya existe.';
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

revoke all on function public.commit_session_diff(jsonb) from public, anon;
grant execute on function public.commit_session_diff(jsonb) to authenticated;
