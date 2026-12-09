-- Reta Completa. El dinero no se queda en la plataforma:
-- el apartado siempre va a la CLABE del dueño; las partes van al capitán
-- (modo captain, el default) o también al dueño (modo direct).

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('captain', 'owner')),
  name text not null,
  email text,
  phone10 text,
  clabe text,
  pey_bank_account_id text,
  codi_status text not null default 'pending' check (codi_status in ('pending', 'active', 'error')),
  created_at timestamptz not null default now()
);

create table players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone10 text not null,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  captain_id uuid not null references profiles (id),
  created_at timestamptz not null default now()
);

create table team_members (
  team_id uuid not null references teams (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  primary key (team_id, player_id)
);

create table courts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles (id),
  name text not null,
  venue text not null default '',
  sport text not null check (sport in ('futbol', 'padel', 'tenis', 'basquet')),
  hourly_price_cents integer not null check (hourly_price_cents > 0),
  clabe text not null,
  pey_bank_account_id text,
  codi_status text not null default 'pending' check (codi_status in ('pending', 'active', 'error')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table reservations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams (id),
  court_id uuid not null references courts (id),
  captain_id uuid not null references profiles (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  total_cents integer not null check (total_cents > 0),
  deposit_cents integer not null check (deposit_cents > 0),
  player_count integer not null check (player_count > 0),
  payment_mode text not null default 'captain' check (payment_mode in ('captain', 'direct')),
  status text not null default 'draft' check (status in ('draft', 'claimed', 'confirmed', 'failed', 'cancelled')),
  claim_expires_at timestamptz,
  claimed_at timestamptz,
  confirmed_at timestamptz,
  failed_at timestamptz,
  shares_issued_at timestamptz,
  created_at timestamptz not null default now(),
  constraint reservation_window check (ends_at > starts_at),
  constraint deposit_below_total check (deposit_cents < total_cents)
);

-- Una hora confirmada o apartada no se puede pisar. Los borradores no bloquean.
alter table reservations
  add constraint reservations_no_overlap
  exclude using gist (
    court_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('claimed', 'confirmed'));

create table payments (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations (id) on delete cascade,
  player_id uuid references players (id),
  kind text not null check (kind in ('deposit', 'share')),
  amount_cents integer not null check (amount_cents > 0),
  charge_cents integer not null check (charge_cents > 0),
  status text not null check (status in ('pending', 'sent', 'paid', 'covered', 'expired', 'refund_due')),
  payee text not null check (payee in ('owner', 'captain')),
  num_ref text not null,
  concept text not null,
  pey_transaction_id text,
  pey_codi_id text,
  pey_qr_id text,
  qr_string text,
  qr_image text,
  bank_account_id text,
  -- CLABE de quien pagó. Solo para armar el reembolso manual. pey no tiene reembolso.
  payer_clabe text,
  tracking_key text,
  -- Precisión de un segundo. No ordenar ni deduplicar por esta columna.
  date_paid timestamptz,
  charge_expires_at timestamptz,
  attempt integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index payments_one_deposit on payments (reservation_id) where kind = 'deposit';
create unique index payments_one_share on payments (reservation_id, player_id) where kind = 'share';
create index payments_by_tx on payments (pey_transaction_id);
create index payments_by_qr on payments (pey_qr_id);
create index payments_by_created on payments (reservation_id, created_at, id);

create table charge_attempts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments (id) on delete cascade,
  transaction_id text,
  qr_id text,
  num_ref text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index charge_attempts_tx on charge_attempts (transaction_id);
create index charge_attempts_qr on charge_attempts (qr_id);

create table penalties (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references reservations (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);

create table owner_payouts (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references reservations (id) on delete cascade,
  amount_cents integer not null check (amount_cents >= 0),
  reference text not null,
  payee_clabe text not null,
  status text not null check (status in ('pending', 'paid', 'not_required')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table webhook_events (
  webhook_id text primary key,
  transaction_id text,
  type text not null,
  note text,
  payload jsonb,
  created_at timestamptz not null default now()
);

create table applied_transactions (
  transaction_id text primary key,
  payment_id uuid references payments (id),
  webhook_id text,
  created_at timestamptz not null default now()
);

create table notices (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations (id) on delete cascade,
  kind text not null,
  audience text not null check (audience in ('captain', 'player', 'owner')),
  phone10 text,
  channel text not null check (channel in ('in_app', 'whatsapp')),
  body text not null,
  created_at timestamptz not null default now(),
  unique (reservation_id, kind, channel, phone10)
);

create index reservations_captain on reservations (captain_id, created_at desc);
create index reservations_court on reservations (court_id, created_at desc);

-- Rol sin recursión contra la política de profiles.
create or replace function current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from profiles where id = auth.uid();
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
    join courts c on c.id = r.court_id
    where r.id = rid
      and (r.captain_id = auth.uid() or c.owner_id = auth.uid())
  );
$$;

alter table profiles enable row level security;
alter table players enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table courts enable row level security;
alter table reservations enable row level security;
alter table payments enable row level security;
alter table charge_attempts enable row level security;
alter table penalties enable row level security;
alter table owner_payouts enable row level security;
alter table webhook_events enable row level security;
alter table applied_transactions enable row level security;
alter table notices enable row level security;

create policy profiles_self on profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_update_self on profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy courts_owner_all on courts
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and current_profile_role() = 'owner');

create policy courts_captain_read on courts
  for select to authenticated
  using (active = true and current_profile_role() = 'captain');

create policy teams_captain on teams
  for all to authenticated
  using (captain_id = auth.uid())
  with check (captain_id = auth.uid() and current_profile_role() = 'captain');

create policy teams_owner_read on teams
  for select to authenticated
  using (
    exists (
      select 1 from reservations r
      join courts c on c.id = r.court_id
      where r.team_id = teams.id and c.owner_id = auth.uid()
    )
  );

create policy players_own on players
  for select to authenticated
  using (
    created_by = auth.uid()
    or exists (
      select 1 from team_members tm
      join teams t on t.id = tm.team_id
      where tm.player_id = players.id and t.captain_id = auth.uid()
    )
    or exists (
      select 1 from payments p
      join reservations r on r.id = p.reservation_id
      join courts c on c.id = r.court_id
      where p.player_id = players.id and c.owner_id = auth.uid()
    )
  );

create policy players_insert on players
  for insert to authenticated
  with check (created_by = auth.uid() and current_profile_role() = 'captain');

create policy members_captain on team_members
  for all to authenticated
  using (
    exists (select 1 from teams t where t.id = team_members.team_id and t.captain_id = auth.uid())
  )
  with check (
    exists (select 1 from teams t where t.id = team_members.team_id and t.captain_id = auth.uid())
  );

create policy members_owner_read on team_members
  for select to authenticated
  using (
    exists (
      select 1 from reservations r
      join courts c on c.id = r.court_id
      where r.team_id = team_members.team_id and c.owner_id = auth.uid()
    )
  );

create policy reservations_captain on reservations
  for select to authenticated
  using (captain_id = auth.uid());

create policy reservations_owner on reservations
  for select to authenticated
  using (exists (select 1 from courts c where c.id = reservations.court_id and c.owner_id = auth.uid()));

create policy reservations_insert on reservations
  for insert to authenticated
  with check (captain_id = auth.uid() and current_profile_role() = 'captain');

-- El estado lo mueve el servidor (service role). El capitán solo puede cancelar un borrador.
create policy reservations_cancel on reservations
  for update to authenticated
  using (captain_id = auth.uid() and status = 'draft')
  with check (captain_id = auth.uid() and status = 'cancelled');

create policy payments_read on payments
  for select to authenticated
  using (can_see_reservation(reservation_id));

create policy attempts_read on charge_attempts
  for select to authenticated
  using (exists (select 1 from payments p where p.id = charge_attempts.payment_id and can_see_reservation(p.reservation_id)));

create policy penalties_read on penalties
  for select to authenticated
  using (can_see_reservation(reservation_id));

create policy payouts_read on owner_payouts
  for select to authenticated
  using (can_see_reservation(reservation_id));

create policy payouts_mark on owner_payouts
  for update to authenticated
  using (can_see_reservation(reservation_id) and status = 'pending')
  with check (can_see_reservation(reservation_id) and status in ('pending', 'paid'));

create policy notices_read on notices
  for select to authenticated
  using (can_see_reservation(reservation_id));

-- Webhooks y transacciones aplicadas: solo service role (pasa por encima de RLS).
-- No hay política para authenticated ni anon.

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, role, name, email, phone10)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' = 'owner' then 'owner' else 'captain' end,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), 'Sin nombre'),
    new.email,
    nullif(new.raw_user_meta_data->>'phone10', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Aviso de pago, atómico. Dedup por webhook-id y por transactionId.
-- date_paid se guarda y no se usa para ordenar.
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
    v_res.status = 'failed';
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
        insert into owner_payouts (reservation_id, amount_cents, reference, payee_clabe, status, created_at)
        values (
          v_res.id,
          v_res.total_cents - v_res.deposit_cents,
          v_team,
          v_clabe,
          case when v_res.payment_mode = 'direct' then 'not_required' else 'pending' end,
          p_now
        )
        on conflict (reservation_id) do nothing;
        update webhook_events set note = 'confirmed' where webhook_id = p_webhook_id;
        return jsonb_build_object('result', 'confirmed', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
      end if;
    end if;
  end if;

  update webhook_events set note = 'paid' where webhook_id = p_webhook_id;
  return jsonb_build_object('result', 'paid', 'reservation_id', v_res.id, 'payment_id', v_payment.id);
end;
$$;

revoke all on function apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) from public;
grant execute on function apply_codi_event(text, text, text, text, uuid, integer, text, text, timestamptz, jsonb, timestamptz, integer) to service_role;

create or replace function expire_due_claims(p_now timestamptz)
returns table (reservation_id uuid)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with doomed as (
    update reservations
    set status = 'failed', failed_at = p_now
    where status = 'claimed' and claim_expires_at is not null and claim_expires_at <= p_now
    returning id, deposit_cents
  ),
  pen as (
    insert into penalties (reservation_id, amount_cents, created_at)
    select id, deposit_cents, p_now from doomed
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

revoke all on function expire_due_claims(timestamptz) from public;
grant execute on function expire_due_claims(timestamptz) to service_role;

do $$
begin
  alter publication supabase_realtime add table public.reservations;
exception when others then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.payments;
exception when others then null;
end $$;
