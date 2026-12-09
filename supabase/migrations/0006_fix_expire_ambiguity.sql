-- reservation_id también es la columna de retorno, y Postgres la confunde
-- con la columna de las tablas. Sin esto, abrir la app truena al vencer apartados.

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
  from doomed
  where exists (select 1 from pen)
     or exists (select 1 from refunds)
     or doomed.id is not null;
end;
$$;

revoke all on function public.expire_my_due_claims() from public, anon;
grant execute on function public.expire_my_due_claims() to authenticated;
