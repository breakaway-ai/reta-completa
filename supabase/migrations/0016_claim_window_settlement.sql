-- La misma claim_expires_at del apartado corre hasta que el capitán cierra con el dueño.

create or replace function public.reservation_settlement_pending(p_reservation_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from owner_payouts op
    where op.reservation_id = p_reservation_id
      and op.status = 'pending'
      and op.amount_cents > 0
  )
  and not exists (
    select 1
    from payments p
    where p.reservation_id = p_reservation_id
      and p.kind = 'settlement'
      and p.status in ('paid', 'covered')
  );
$$;

create or replace function public.reservation_claim_window_due(p_reservation_id uuid, p_now timestamptz)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from reservations r
    where r.id = p_reservation_id
      and r.claim_expires_at is not null
      and r.claim_expires_at <= p_now
      and (
        r.status = 'claimed'
        or (r.status = 'confirmed' and public.reservation_settlement_pending(r.id))
      )
  );
$$;

create or replace function expire_due_claims(p_now timestamptz)
returns table (reservation_id uuid)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with doomed as (
    update reservations r
    set status = 'failed', failed_at = p_now
    where r.claim_expires_at is not null
      and r.claim_expires_at <= p_now
      and (
        r.status = 'claimed'
        or (r.status = 'confirmed' and public.reservation_settlement_pending(r.id))
      )
    returning r.id, r.deposit_cents
  ),
  pen as (
    insert into penalties (reservation_id, amount_cents, created_at)
    select doomed.id, doomed.deposit_cents, p_now from doomed
    on conflict (reservation_id) do nothing
    returning penalties.reservation_id
  ),
  refunds as (
    update payments
    set status = 'refund_due'
    where payments.reservation_id in (select doomed.id from doomed)
      and kind = 'share'
      and status = 'paid'
    returning payments.reservation_id
  )
  select doomed.id as reservation_id
  from doomed;
end;
$$;

revoke all on function expire_due_claims(timestamptz) from public;
grant execute on function expire_due_claims(timestamptz) to service_role;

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
    where r.claim_expires_at is not null
      and r.claim_expires_at <= now()
      and (
        r.status = 'claimed'
        or (r.status = 'confirmed' and public.reservation_settlement_pending(r.id))
      )
      and (
        r.captain_id = uid
        or exists (select 1 from courts c where c.id = r.court_id and c.owner_id = uid)
      )
    returning r.id, r.deposit_cents
  ),
  pen as (
    insert into penalties (reservation_id, amount_cents, created_at)
    select doomed.id, doomed.deposit_cents, now() from doomed
    on conflict (reservation_id) do nothing
    returning penalties.reservation_id
  ),
  refunds as (
    update payments
    set status = 'refund_due'
    where payments.reservation_id in (select doomed.id from doomed)
      and kind = 'share'
      and status = 'paid'
    returning payments.reservation_id
  )
  select doomed.id as reservation_id
  from doomed;
end;
$$;

revoke all on function public.expire_my_due_claims() from public, anon;
grant execute on function public.expire_my_due_claims() to authenticated;

-- Vence claimed o confirmed con cierre pendiente antes de aplicar el pago.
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

  if public.reservation_claim_window_due(v_res.id, p_now) then
    update reservations set status = 'failed', failed_at = p_now
    where id = v_res.id and status in ('claimed', 'confirmed');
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