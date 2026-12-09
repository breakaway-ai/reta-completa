-- El webhook de pey no trae sesión, y en Vercel no hay service role.
-- Estas funciones solo corren si el servidor manda el secreto guardado
-- en server_secrets (el mismo valor que PEY_WEBHOOK_SECRET). Sin ese
-- secreto, anon no puede marcar pagos.

create table if not exists public.server_secrets (
  name text primary key,
  value text not null
);

alter table public.server_secrets enable row level security;
revoke all on table public.server_secrets from public, anon, authenticated;

create or replace function public.server_secret_ok(p_secret text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  expected text;
begin
  select value into expected from public.server_secrets where name = 'pey_reconcile';
  return expected is not null
    and p_secret is not null
    and length(p_secret) > 0
    and p_secret = expected;
end;
$$;

revoke all on function public.server_secret_ok(text) from public, anon, authenticated;

create or replace function public.apply_trusted_codi_event(
  p_secret text,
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
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  return public.apply_codi_event(
    p_webhook_id, p_type, p_transaction_id, p_qr_id, p_payment_id,
    p_amount_cents, p_payer_clabe, p_tracking_key, p_date_paid, p_payload,
    p_now, p_claim_seconds
  );
end;
$$;

revoke all on function public.apply_trusted_codi_event(text, text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public;
grant execute on function public.apply_trusted_codi_event(text, text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to anon, authenticated;

-- Datos que el servidor necesita para armar las partes, aunque quien mira
-- la reta sea un jugador y RLS no le deje ver al resto de la banda.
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
      'peyBankAccountId', v_captain.pey_bank_account_id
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
        'amountCents', p.amount_cents
      ))
      from payments p
      where p.reservation_id = v_res.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.charge_context(text, uuid) from public;
grant execute on function public.charge_context(text, uuid) to anon, authenticated;

create or replace function public.insert_share_payments(
  p_secret text,
  p_reservation_id uuid,
  p_rows jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res reservations%rowtype;
  v_captain_phone text;
  row jsonb;
  v_player uuid;
  v_phone text;
  v_sum integer := 0;
  v_count integer := 0;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select * into v_res from reservations where id = p_reservation_id for update;
  if v_res.id is null or v_res.status <> 'claimed' then
    raise exception 'La reta no está apartada.';
  end if;
  if v_res.shares_issued_at is not null
     or exists (select 1 from payments where reservation_id = v_res.id and kind = 'share') then
    return coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'playerId', p.player_id, 'status', p.status))
      from payments p
      where p.reservation_id = v_res.id and p.kind = 'share'
    ), '[]'::jsonb);
  end if;
  if not exists (
    select 1 from payments
    where reservation_id = v_res.id and kind = 'deposit' and status = 'paid'
  ) then
    raise exception 'El apartado todavía no cae.';
  end if;
  select phone10 into v_captain_phone from profiles where id = v_res.captain_id;
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Las partes no tienen forma válida.';
  end if;
  for row in select value from jsonb_array_elements(p_rows)
  loop
    v_player := (row ->> 'playerId')::uuid;
    if not exists (
      select 1 from team_members tm
      where tm.team_id = v_res.team_id and tm.player_id = v_player
    ) then
      raise exception 'Ese jugador no está en la reta.';
    end if;
    select phone10 into v_phone from players where id = v_player;
    if row ->> 'status' = 'covered' and v_phone is distinct from v_captain_phone then
      raise exception 'Solo la parte del propio capitán puede quedar cubierta.';
    end if;
    if row ->> 'status' not in ('pending', 'covered') then
      raise exception 'La parte nueva tiene que nacer pendiente.';
    end if;
    if coalesce((row ->> 'amountCents')::integer, 0) < 1 then
      raise exception 'La parte quedó en cero.';
    end if;
    v_sum := v_sum + (row ->> 'amountCents')::integer;
    v_count := v_count + 1;
    insert into payments (
      id, reservation_id, player_id, kind, amount_cents, charge_cents, status, payee,
      num_ref, concept, bank_account_id, attempt, created_at
    ) values (
      (row ->> 'id')::uuid,
      v_res.id,
      v_player,
      'share',
      (row ->> 'amountCents')::integer,
      (row ->> 'chargeCents')::integer,
      row ->> 'status',
      case when row ->> 'payee' = 'owner' then 'owner' else 'captain' end,
      row ->> 'numRef',
      row ->> 'concept',
      nullif(row ->> 'bankAccountId', ''),
      0,
      now()
    );
  end loop;
  if v_count < 1 or v_sum is distinct from (v_res.total_cents - v_res.deposit_cents) then
    raise exception 'Las partes no suman lo que falta de la cancha.';
  end if;
  update reservations set shares_issued_at = now()
  where id = v_res.id and shares_issued_at is null;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'playerId', p.player_id, 'status', p.status))
    from payments p
    where p.reservation_id = v_res.id and p.kind = 'share'
  ), '[]'::jsonb);
exception
  when unique_violation then
    return coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'playerId', p.player_id, 'status', p.status))
      from payments p
      where p.reservation_id = p_reservation_id and p.kind = 'share'
    ), '[]'::jsonb);
end;
$$;

revoke all on function public.insert_share_payments(text, uuid, jsonb) from public;
grant execute on function public.insert_share_payments(text, uuid, jsonb) to anon, authenticated;

create or replace function public.save_sent_charge(p_secret text, p_row jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay payments%rowtype;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_row ->> 'status' not in ('pending', 'sent', 'expired') then
    raise exception 'Ese estado de cobro no se cambia desde aquí.';
  end if;
  select * into v_pay from payments where id = (p_row ->> 'paymentId')::uuid for update;
  if v_pay.id is null or v_pay.status not in ('pending', 'sent', 'expired') then
    raise exception 'Ese cobro ya no se puede reenviar.';
  end if;
  update payments set
    status = p_row ->> 'status',
    pey_transaction_id = nullif(p_row ->> 'peyTransactionId', ''),
    pey_codi_id = nullif(p_row ->> 'peyCodiId', ''),
    pey_qr_id = nullif(p_row ->> 'peyQrId', ''),
    qr_string = nullif(p_row ->> 'qrString', ''),
    qr_image = nullif(p_row ->> 'qrImage', ''),
    bank_account_id = coalesce(nullif(p_row ->> 'bankAccountId', ''), bank_account_id),
    charge_expires_at = nullif(p_row ->> 'chargeExpiresAt', '')::timestamptz,
    num_ref = coalesce(nullif(p_row ->> 'numRef', ''), num_ref),
    attempt = coalesce((p_row ->> 'attempt')::integer, attempt)
  where id = v_pay.id;
  if nullif(p_row ->> 'attemptId', '') is not null then
    insert into charge_attempts (id, payment_id, transaction_id, qr_id, num_ref, expires_at, created_at)
    values (
      (p_row ->> 'attemptId')::uuid,
      v_pay.id,
      nullif(p_row ->> 'peyTransactionId', ''),
      nullif(p_row ->> 'peyQrId', ''),
      coalesce(nullif(p_row ->> 'numRef', ''), v_pay.num_ref),
      nullif(p_row ->> 'chargeExpiresAt', '')::timestamptz,
      now()
    )
    on conflict (id) do nothing;
  end if;
end;
$$;

revoke all on function public.save_sent_charge(text, jsonb) from public;
grant execute on function public.save_sent_charge(text, jsonb) to anon, authenticated;

create or replace function public.insert_flow_notices(p_secret text, p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  row jsonb;
begin
  if not public.server_secret_ok(p_secret) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_rows, '[]'::jsonb)) is distinct from 'array' then
    raise exception 'Los avisos no tienen forma válida.';
  end if;
  for row in select value from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    if not exists (select 1 from reservations where id = (row ->> 'reservationId')::uuid) then
      raise exception 'No encontramos la reta de ese aviso.';
    end if;
    if row ->> 'audience' not in ('captain', 'player', 'owner')
       or row ->> 'channel' not in ('in_app', 'whatsapp')
       or length(coalesce(row ->> 'body', '')) < 1 then
      raise exception 'Ese aviso no es válido.';
    end if;
    insert into notices (reservation_id, kind, audience, phone10, channel, body, created_at)
    values (
      (row ->> 'reservationId')::uuid,
      left(row ->> 'kind', 80),
      row ->> 'audience',
      nullif(row ->> 'phone10', ''),
      row ->> 'channel',
      left(row ->> 'body', 4000),
      coalesce(nullif(row ->> 'createdAt', '')::timestamptz, now())
    )
    on conflict (reservation_id, kind, channel, phone10) do nothing;
  end loop;
end;
$$;

revoke all on function public.insert_flow_notices(text, jsonb) from public;
grant execute on function public.insert_flow_notices(text, jsonb) to anon, authenticated;
