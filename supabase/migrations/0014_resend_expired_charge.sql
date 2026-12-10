-- Reenviar una notificación CoDi sin dejar dos cobros vivos.
-- El candado dura 60 segundos. Solo se toma si el cobro anterior ya caducó.
-- Quien ve la reta (capitán o jugador) puede reenviar. No puede marcar el pago como pagado.

create or replace function public.claim_charge_resend(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_pay payments%rowtype;
begin
  if uid is null then
    raise exception 'Necesitas entrar.' using errcode = '42501';
  end if;
  select * into v_pay from payments where id = p_payment_id for update;
  if v_pay.id is null then
    return jsonb_build_object('claimed', false, 'reason', 'missing');
  end if;
  if not public.can_see_reservation(v_pay.reservation_id) then
    raise exception 'No puedes reenviar ese cobro.' using errcode = '42501';
  end if;
  if v_pay.status in ('paid', 'covered', 'refund_due') then
    return jsonb_build_object('claimed', false, 'reason', 'paid');
  end if;
  if (v_pay.pey_transaction_id is not null or v_pay.pey_qr_id is not null)
     and (v_pay.charge_expires_at is null or v_pay.charge_expires_at > now()) then
    return jsonb_build_object('claimed', false, 'reason', 'still_open');
  end if;
  update payments
  set charge_expires_at = now() + interval '60 seconds'
  where id = v_pay.id;
  return jsonb_build_object('claimed', true, 'previous', v_pay.charge_expires_at);
end;
$$;

create or replace function public.release_charge_resend(
  p_payment_id uuid,
  p_previous timestamptz,
  p_expected_transaction_id text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_pay payments%rowtype;
begin
  if uid is null then
    raise exception 'Necesitas entrar.' using errcode = '42501';
  end if;
  select * into v_pay from payments where id = p_payment_id for update;
  if v_pay.id is null then
    return;
  end if;
  if not public.can_see_reservation(v_pay.reservation_id) then
    raise exception 'No puedes reenviar ese cobro.' using errcode = '42501';
  end if;
  if v_pay.pey_transaction_id is distinct from nullif(p_expected_transaction_id, '') then
    return;
  end if;
  if v_pay.status in ('paid', 'covered', 'refund_due') then
    return;
  end if;
  update payments
  set charge_expires_at = p_previous
  where id = v_pay.id;
end;
$$;

create or replace function public.save_replaced_charge(
  p_payment_id uuid,
  p_transaction_id text,
  p_codi_id text,
  p_num_ref text,
  p_expires_at timestamptz
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_pay payments%rowtype;
begin
  if uid is null then
    raise exception 'Necesitas entrar.' using errcode = '42501';
  end if;
  select * into v_pay from payments where id = p_payment_id for update;
  if v_pay.id is null then
    raise exception 'No encontramos el cobro.';
  end if;
  if not public.can_see_reservation(v_pay.reservation_id) then
    raise exception 'No puedes reenviar ese cobro.' using errcode = '42501';
  end if;
  if v_pay.status in ('paid', 'covered', 'refund_due') then
    return;
  end if;
  if p_transaction_id is null or length(p_transaction_id) < 4 then
    raise exception 'La notificación no se creó.';
  end if;
  if p_num_ref is null or p_num_ref !~ '^[0-9]{1,7}$' then
    raise exception 'La referencia no sirve.';
  end if;
  update payments set
    pey_transaction_id = p_transaction_id,
    pey_codi_id = nullif(p_codi_id, ''),
    num_ref = p_num_ref,
    status = 'sent',
    charge_expires_at = p_expires_at,
    qr_string = null,
    qr_image = null,
    attempt = attempt + 1
  where id = v_pay.id;
  insert into charge_attempts (payment_id, transaction_id, qr_id, num_ref, expires_at)
  values (v_pay.id, p_transaction_id, null, p_num_ref, p_expires_at);
end;
$$;

revoke all on function public.claim_charge_resend(uuid) from public;
grant execute on function public.claim_charge_resend(uuid) to authenticated;

revoke all on function public.release_charge_resend(uuid, timestamptz, text) from public;
grant execute on function public.release_charge_resend(uuid, timestamptz, text) to authenticated;

revoke all on function public.save_replaced_charge(uuid, text, text, text, timestamptz) from public;
grant execute on function public.save_replaced_charge(uuid, text, text, text, timestamptz) to authenticated;
