-- Quien ve la reta puede guardar el QR de su cobro.
-- No puede marcar el pago como pagado: eso sigue en apply_codi_event.

create or replace function public.save_payment_qr(
  p_payment_id uuid,
  p_qr_id text,
  p_qr_string text,
  p_qr_image text,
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
    raise exception 'No puedes generar ese código.' using errcode = '42501';
  end if;
  if v_pay.status in ('paid', 'covered', 'refund_due') then
    return;
  end if;
  if p_qr_id is null or length(p_qr_id) < 4 or p_qr_image is null or length(p_qr_image) < 20 then
    raise exception 'El código no sirve.';
  end if;
  update payments set
    pey_qr_id = p_qr_id,
    qr_string = p_qr_string,
    qr_image = p_qr_image,
    charge_expires_at = p_expires_at,
    status = case when status in ('pending', 'expired') then 'sent' else status end,
    attempt = attempt + 1
  where id = v_pay.id;
  insert into charge_attempts (payment_id, transaction_id, qr_id, num_ref, expires_at)
  values (v_pay.id, v_pay.pey_transaction_id, p_qr_id, v_pay.num_ref, p_expires_at);
end;
$$;

revoke all on function public.save_payment_qr(uuid, text, text, text, timestamptz) from public;
grant execute on function public.save_payment_qr(uuid, text, text, text, timestamptz) to authenticated;
