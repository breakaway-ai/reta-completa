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
        'amountCents', p.amount_cents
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