import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { visibleAccountEmail } from "@/lib/auth/account";
import { claimWindowSeconds, hasServiceRole, requireSupabase, requireSupabaseAuth } from "@/lib/env";
import type { Applied, Attempt, Court, Data, Member, Notice, Payment, Payout, Penalty, Player, Reservation, Team, User, WebEvent } from "@/lib/domain/model";
import type { FlowResult, IncomingPayment } from "@/lib/domain/model";

let adminClient: SupabaseClient | undefined;

export function adminDb(): SupabaseClient {
  if (!adminClient) {
    const { url, serviceRoleKey } = requireSupabase();
    adminClient = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

function asStatus<T extends string>(value: unknown, fallback: T): T {
  return (typeof value === "string" ? value : fallback) as T;
}

function mapUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    role: row.role === "owner" ? "owner" : "captain",
    name: String(row.name ?? ""),
    email: visibleAccountEmail(row.email as string | null),
    phone10: (row.phone10 as string | null) ?? null,
    passwordHash: null,
    passwordSalt: null,
    clabe: (row.clabe as string | null) ?? null,
    peyBankAccountId: (row.pey_bank_account_id as string | null) ?? null,
    codiStatus: asStatus(row.codi_status, "pending"),
    createdAt: String(row.created_at),
  };
}

function mapPlayer(row: Record<string, unknown>): Player {
  return {
    id: String(row.id),
    name: String(row.name),
    phone10: String(row.phone10),
    email: (row.email as string | null) ?? null,
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
  };
}

function mapTeam(row: Record<string, unknown>): Team {
  return { id: String(row.id), name: String(row.name), captainId: String(row.captain_id), createdAt: String(row.created_at) };
}

function mapCourt(row: Record<string, unknown>): Court {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    name: String(row.name),
    venue: String(row.venue ?? ""),
    sport: asStatus(row.sport, "futbol"),
    label: (row.label as string | null) ?? null,
    hourlyPriceCents: Number(row.hourly_price_cents),
    depositCents: row.deposit_cents == null ? null : Number(row.deposit_cents),
    availability: (row.availability as string | null) ?? null,
    opensHour: Number(row.opens_hour ?? 7),
    closesHour: Number(row.closes_hour ?? 22),
    clabe: String(row.clabe),
    peyBankAccountId: (row.pey_bank_account_id as string | null) ?? null,
    codiStatus: asStatus(row.codi_status, "pending"),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
  };
}

function mapReservation(row: Record<string, unknown>): Reservation {
  return {
    id: String(row.id),
    teamId: String(row.team_id),
    courtId: String(row.court_id),
    captainId: String(row.captain_id),
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    totalCents: Number(row.total_cents),
    depositCents: Number(row.deposit_cents),
    playerCount: Number(row.player_count),
    paymentMode: row.payment_mode === "direct" ? "direct" : "captain",
    status: asStatus(row.status, "draft"),
    claimExpiresAt: (row.claim_expires_at as string | null) ?? null,
    claimedAt: (row.claimed_at as string | null) ?? null,
    confirmedAt: (row.confirmed_at as string | null) ?? null,
    failedAt: (row.failed_at as string | null) ?? null,
    sharesIssuedAt: (row.shares_issued_at as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

function mapPayment(row: Record<string, unknown>): Payment {
  return {
    id: String(row.id),
    reservationId: String(row.reservation_id),
    playerId: (row.player_id as string | null) ?? null,
    kind: row.kind === "deposit" ? "deposit" : row.kind === "settlement" ? "settlement" : "share",
    amountCents: Number(row.amount_cents),
    chargeCents: Number(row.charge_cents),
    status: asStatus(row.status, "pending"),
    payee: row.payee === "owner" ? "owner" : "captain",
    numRef: String(row.num_ref),
    concept: String(row.concept ?? ""),
    peyTransactionId: (row.pey_transaction_id as string | null) ?? null,
    peyCodiId: (row.pey_codi_id as string | null) ?? null,
    peyQrId: (row.pey_qr_id as string | null) ?? null,
    qrString: (row.qr_string as string | null) ?? null,
    qrImage: (row.qr_image as string | null) ?? null,
    bankAccountId: (row.bank_account_id as string | null) ?? null,
    payerClabe: (row.payer_clabe as string | null) ?? null,
    trackingKey: (row.tracking_key as string | null) ?? null,
    datePaid: (row.date_paid as string | null) ?? null,
    chargeExpiresAt: (row.charge_expires_at as string | null) ?? null,
    attempt: Number(row.attempt ?? 0),
    createdAt: String(row.created_at),
  };
}

async function rows(db: SupabaseClient, table: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await db.from(table).select("*");
  if (error) throw new Error(error.message);
  return (data ?? []) as Record<string, unknown>[];
}

export async function loadAll(db: SupabaseClient = adminDb()): Promise<Data> {
  const [users, players, teams, members, courts, reservations, payments, attempts, penalties, payouts, events, applied, notices] =
    await Promise.all([
      rows(db, "profiles"),
      rows(db, "players"),
      rows(db, "teams"),
      rows(db, "team_members"),
      rows(db, "courts"),
      rows(db, "reservations"),
      rows(db, "payments"),
      rows(db, "charge_attempts"),
      rows(db, "penalties"),
      rows(db, "owner_payouts"),
      rows(db, "webhook_events"),
      rows(db, "applied_transactions"),
      rows(db, "notices"),
    ]);
  return {
    users: users.map(mapUser),
    players: players.map(mapPlayer),
    teams: teams.map(mapTeam),
    members: members.map((row) => ({ teamId: String(row.team_id), playerId: String(row.player_id) })),
    courts: courts.map(mapCourt),
    reservations: reservations.map(mapReservation),
    payments: payments.map(mapPayment),
    attempts: attempts.map((row) => ({
      id: String(row.id),
      paymentId: String(row.payment_id),
      transactionId: (row.transaction_id as string | null) ?? null,
      qrId: (row.qr_id as string | null) ?? null,
      numRef: String(row.num_ref),
      expiresAt: (row.expires_at as string | null) ?? null,
      createdAt: String(row.created_at),
    })),
    penalties: penalties.map((row) => ({
      id: String(row.id),
      reservationId: String(row.reservation_id),
      amountCents: Number(row.amount_cents),
      createdAt: String(row.created_at),
    })),
    payouts: payouts.map((row) => ({
      id: String(row.id),
      reservationId: String(row.reservation_id),
      amountCents: Number(row.amount_cents),
      reference: String(row.reference),
      payeeClabe: String(row.payee_clabe),
      status: asStatus(row.status, "pending"),
      createdAt: String(row.created_at),
      paidAt: (row.paid_at as string | null) ?? null,
    })),
    events: events.map((row) => ({
      webhookId: String(row.webhook_id),
      transactionId: (row.transaction_id as string | null) ?? null,
      type: String(row.type),
      note: (row.note as string | null) ?? null,
      createdAt: String(row.created_at),
    })),
    applied: applied.map((row) => ({
      transactionId: String(row.transaction_id),
      paymentId: (row.payment_id as string | null) ?? null,
    })),
    notices: notices.map((row) => ({
      id: String(row.id),
      reservationId: String(row.reservation_id),
      kind: String(row.kind),
      audience: asStatus(row.audience, "captain"),
      phone10: (row.phone10 as string | null) ?? null,
      channel: row.channel === "whatsapp" ? "whatsapp" : "in_app",
      body: String(row.body),
      createdAt: String(row.created_at),
    })),
  };
}

async function upsert(table: string, payload: Record<string, unknown>[], onConflict: string) {
  if (payload.length === 0) return;
  const { error } = await adminDb().from(table).upsert(payload, { onConflict });
  if (error) throw new Error(`${table}: ${error.message}`);
}

function changed<T>(before: T[], after: T[], key: (row: T) => string): T[] {
  const prev = new Map(before.map((row) => [key(row), JSON.stringify(row)]));
  return after.filter((row) => prev.get(key(row)) !== JSON.stringify(row));
}

async function sessionClient(): Promise<SupabaseClient> {
  const { supabaseServer } = await import("@/lib/auth/current");
  return supabaseServer();
}

function diffPayload(before: Data, after: Data) {
  return {
    profiles: changed(before.users, after.users, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      phone10: row.phone10,
      clabe: row.clabe,
      pey_bank_account_id: row.peyBankAccountId,
      codi_status: row.codiStatus,
    })),
    players: changed(before.players, after.players, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      phone10: row.phone10,
      email: row.email,
      created_at: row.createdAt,
    })),
    teams: changed(before.teams, after.teams, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      created_at: row.createdAt,
    })),
    members: changed(before.members, after.members, (row: Member) => `${row.teamId}:${row.playerId}`).map((row) => ({
      team_id: row.teamId,
      player_id: row.playerId,
    })),
    courts: changed(before.courts, after.courts, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      venue: row.venue,
      sport: row.sport,
      hourly_price_cents: row.hourlyPriceCents,
      deposit_cents: row.depositCents,
      availability: row.availability,
      clabe: row.clabe,
      pey_bank_account_id: row.peyBankAccountId,
      codi_status: row.codiStatus,
      active: row.active,
      created_at: row.createdAt,
    })),
    reservations: changed(before.reservations, after.reservations, (row) => row.id).map((row) => ({
      id: row.id,
      team_id: row.teamId,
      court_id: row.courtId,
      captain_id: row.captainId,
      starts_at: row.startsAt,
      ends_at: row.endsAt,
      total_cents: row.totalCents,
      deposit_cents: row.depositCents,
      player_count: row.playerCount,
      payment_mode: row.paymentMode,
      status: row.status,
      claim_expires_at: row.claimExpiresAt,
      claimed_at: row.claimedAt,
      confirmed_at: row.confirmedAt,
      failed_at: row.failedAt,
      shares_issued_at: row.sharesIssuedAt,
      created_at: row.createdAt,
    })),
    payments: changed(before.payments, after.payments, (row) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      player_id: row.playerId,
      kind: row.kind,
      amount_cents: row.amountCents,
      charge_cents: row.chargeCents,
      status: row.status,
      payee: row.payee,
      num_ref: row.numRef,
      concept: row.concept,
      pey_transaction_id: row.peyTransactionId,
      pey_codi_id: row.peyCodiId,
      pey_qr_id: row.peyQrId,
      qr_string: row.qrString,
      qr_image: row.qrImage,
      bank_account_id: row.bankAccountId,
      payer_clabe: row.payerClabe,
      tracking_key: row.trackingKey,
      date_paid: row.datePaid,
      charge_expires_at: row.chargeExpiresAt,
      attempt: row.attempt,
      created_at: row.createdAt,
    })),
    attempts: changed(before.attempts, after.attempts, (row: Attempt) => row.id).map((row) => ({
      id: row.id,
      payment_id: row.paymentId,
      transaction_id: row.transactionId,
      qr_id: row.qrId,
      num_ref: row.numRef,
      expires_at: row.expiresAt,
      created_at: row.createdAt,
    })),
    payouts: changed(before.payouts, after.payouts, (row: Payout) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      status: row.status,
    })),
    notices: changed(before.notices, after.notices, (row: Notice) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      kind: row.kind,
      audience: row.audience,
      phone10: row.phone10,
      channel: row.channel,
      body: row.body,
      created_at: row.createdAt,
    })),
  };
}

async function persistAsSession(before: Data, after: Data) {
  const payload = diffPayload(before, after);
  const empty = Object.values(payload).every((rows) => rows.length === 0);
  if (empty) return;
  const supabase = await sessionClient();
  const { error } = await supabase.rpc("commit_session_diff", { p_diff: payload });
  if (error) throw new Error(error.message);
  const emails = payload.players.filter((row) => row.email);
  if (emails.length === 0) return;
  const { error: emailError } = await supabase.rpc("set_player_emails", {
    p_rows: emails.map((row) => ({ id: row.id, email: row.email })),
  });
  if (emailError) throw new Error(emailError.message);
}

export async function persistDiff(before: Data, after: Data) {
  if (!hasServiceRole()) {
    await persistAsSession(before, after);
    return;
  }
  await upsert(
    "profiles",
    changed(before.users, after.users, (row) => row.id).map((row) => ({
      id: row.id,
      role: row.role,
      name: row.name,
      email: row.email,
      phone10: row.phone10,
      clabe: row.clabe,
      pey_bank_account_id: row.peyBankAccountId,
      codi_status: row.codiStatus,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "players",
    changed(before.players, after.players, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      phone10: row.phone10,
      created_by: row.createdBy,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "teams",
    changed(before.teams, after.teams, (row) => row.id).map((row) => ({
      id: row.id,
      name: row.name,
      captain_id: row.captainId,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "team_members",
    changed(before.members, after.members, (row: Member) => `${row.teamId}:${row.playerId}`).map((row) => ({
      team_id: row.teamId,
      player_id: row.playerId,
    })),
    "team_id,player_id",
  );
  await upsert(
    "courts",
    changed(before.courts, after.courts, (row) => row.id).map((row) => ({
      id: row.id,
      owner_id: row.ownerId,
      name: row.name,
      venue: row.venue,
      sport: row.sport,
      hourly_price_cents: row.hourlyPriceCents,
      deposit_cents: row.depositCents,
      availability: row.availability,
      clabe: row.clabe,
      pey_bank_account_id: row.peyBankAccountId,
      codi_status: row.codiStatus,
      active: row.active,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "reservations",
    changed(before.reservations, after.reservations, (row) => row.id).map((row) => ({
      id: row.id,
      team_id: row.teamId,
      court_id: row.courtId,
      captain_id: row.captainId,
      starts_at: row.startsAt,
      ends_at: row.endsAt,
      total_cents: row.totalCents,
      deposit_cents: row.depositCents,
      player_count: row.playerCount,
      payment_mode: row.paymentMode,
      status: row.status,
      claim_expires_at: row.claimExpiresAt,
      claimed_at: row.claimedAt,
      confirmed_at: row.confirmedAt,
      failed_at: row.failedAt,
      shares_issued_at: row.sharesIssuedAt,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "payments",
    changed(before.payments, after.payments, (row) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      player_id: row.playerId,
      kind: row.kind,
      amount_cents: row.amountCents,
      charge_cents: row.chargeCents,
      status: row.status,
      payee: row.payee,
      num_ref: row.numRef,
      concept: row.concept,
      pey_transaction_id: row.peyTransactionId,
      pey_codi_id: row.peyCodiId,
      pey_qr_id: row.peyQrId,
      qr_string: row.qrString,
      qr_image: row.qrImage,
      bank_account_id: row.bankAccountId,
      payer_clabe: row.payerClabe,
      tracking_key: row.trackingKey,
      date_paid: row.datePaid,
      charge_expires_at: row.chargeExpiresAt,
      attempt: row.attempt,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "charge_attempts",
    changed(before.attempts, after.attempts, (row: Attempt) => row.id).map((row) => ({
      id: row.id,
      payment_id: row.paymentId,
      transaction_id: row.transactionId,
      qr_id: row.qrId,
      num_ref: row.numRef,
      expires_at: row.expiresAt,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "penalties",
    changed(before.penalties, after.penalties, (row: Penalty) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      amount_cents: row.amountCents,
      created_at: row.createdAt,
    })),
    "id",
  );
  await upsert(
    "owner_payouts",
    changed(before.payouts, after.payouts, (row: Payout) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      amount_cents: row.amountCents,
      reference: row.reference,
      payee_clabe: row.payeeClabe,
      status: row.status,
      created_at: row.createdAt,
      paid_at: row.paidAt,
    })),
    "id",
  );
  await upsert(
    "webhook_events",
    changed(before.events, after.events, (row: WebEvent) => row.webhookId).map((row) => ({
      webhook_id: row.webhookId,
      transaction_id: row.transactionId,
      type: row.type,
      note: row.note,
      created_at: row.createdAt,
    })),
    "webhook_id",
  );
  await upsert(
    "applied_transactions",
    changed(before.applied, after.applied, (row: Applied) => row.transactionId).map((row) => ({
      transaction_id: row.transactionId,
      payment_id: row.paymentId,
    })),
    "transaction_id",
  );
  await upsert(
    "notices",
    changed(before.notices, after.notices, (row: Notice) => row.id).map((row) => ({
      id: row.id,
      reservation_id: row.reservationId,
      kind: row.kind,
      audience: row.audience,
      phone10: row.phone10,
      channel: row.channel,
      body: row.body,
      created_at: row.createdAt,
    })),
    "id",
  );
}

let remoteChain: Promise<unknown> = Promise.resolve();

/** One in-flight mutation per instance. Webhooks use apply_codi_event instead. */
export function withRemote<T>(fn: (data: Data) => Promise<T> | T): Promise<T> {
  const run = remoteChain.then(async () => {
    const before = await loadAll(hasServiceRole() ? adminDb() : await sessionClient());
    const draft = structuredClone(before);
    const result = await fn(draft);
    await persistDiff(before, draft);
    return result;
  });
  remoteChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function applyRemote(event: IncomingPayment, now: string): Promise<{ result: FlowResult; reservationId: string | null }> {
  const db = hasServiceRole() ? adminDb() : await sessionClient();
  const { data, error } = await db.rpc(hasServiceRole() ? "apply_codi_event" : "apply_visible_codi_event", {
    p_webhook_id: event.webhookId,
    p_type: event.type,
    p_transaction_id: event.transactionId ?? null,
    p_qr_id: event.codiQrId ?? null,
    p_payment_id: event.paymentId ?? null,
    p_amount_cents: event.amountCents ?? null,
    p_payer_clabe: event.payerClabe ?? null,
    p_tracking_key: event.trackingKey ?? null,
    p_date_paid: event.datePaid ?? null,
    p_payload: event,
    p_now: now,
    p_claim_seconds: claimWindowSeconds(),
  });
  if (error) throw new Error(error.message);
  const body = (data ?? {}) as { result?: FlowResult; reservation_id?: string };
  return { result: body.result ?? "ignored", reservationId: body.reservation_id ?? null };
}

export async function expireMine(): Promise<string[] | null> {
  const supabase = await sessionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase.rpc("expire_my_due_claims");
  if (error) throw new Error(error.message);
  return ((data ?? []) as { reservation_id: string }[]).map((row) => row.reservation_id);
}

function anonDb(): SupabaseClient {
  const { url, anonKey } = requireSupabaseAuth();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function secretDenied(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  return code === "42501" || /no autorizado|permission denied|necesitas entrar/i.test(message);
}

function rpcArgs(event: IncomingPayment, now: string) {
  return {
    p_webhook_id: event.webhookId,
    p_type: event.type,
    p_transaction_id: event.transactionId ?? null,
    p_qr_id: event.codiQrId ?? null,
    p_payment_id: event.paymentId ?? null,
    p_amount_cents: event.amountCents ?? null,
    p_payer_clabe: event.payerClabe ?? null,
    p_tracking_key: event.trackingKey ?? null,
    p_date_paid: event.datePaid ?? null,
    p_payload: event,
    p_now: now,
    p_claim_seconds: claimWindowSeconds(),
  };
}

/** Webhook and reconciliation. The secret never goes to the browser. */
export async function applyTrustedRemote(
  event: IncomingPayment,
  secret: string,
  now: string,
): Promise<{ result: FlowResult; reservationId: string | null }> {
  const { data, error } = await anonDb().rpc("apply_trusted_codi_event", {
    p_secret: secret,
    ...rpcArgs(event, now),
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
  const body = (data ?? {}) as { result?: FlowResult; reservation_id?: string };
  return { result: body.result ?? "ignored", reservationId: body.reservation_id ?? null };
}

export type ChargeContext = {
  reservation: {
    id: string;
    status: string;
    totalCents: number;
    depositCents: number;
    paymentMode: "captain" | "direct";
    playerCount: number;
    startsAt: string;
    sharesIssuedAt: string | null;
    captainId: string;
    teamId: string;
    courtId: string;
  };
  teamName: string;
  captain: { id: string; name: string; phone10: string | null; peyBankAccountId: string | null; codiStatus: "pending" | "active" | "error" };
  owner: { id: string; name: string; phone10: string | null };
  court: { id: string; name: string; clabe: string; peyBankAccountId: string | null };
  players: { id: string; name: string; phone10: string; email: string | null }[];
  shares: { id: string; playerId: string; status: string; amountCents: number; chargeCents: number; numRef: string; concept: string; bankAccountId: string | null; peyTransactionId: string | null; peyQrId: string | null }[];
  payments: {
    id: string;
    playerId: string | null;
    kind: string;
    status: string;
    amountCents: number;
    attempt?: number;
    peyTransactionId?: string | null;
  }[];
};

export async function chargeContext(secret: string, reservationId: string): Promise<ChargeContext> {
  const { data, error } = await anonDb().rpc("charge_context", { p_secret: secret, p_reservation_id: reservationId });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
  return data as ChargeContext;
}

export async function insertSharePayments(secret: string, reservationId: string, rows: unknown[]): Promise<{ id: string; playerId: string; status: string }[]> {
  const { data, error } = await anonDb().rpc("insert_share_payments", {
    p_secret: secret,
    p_reservation_id: reservationId,
    p_rows: rows,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
  return (data ?? []) as { id: string; playerId: string; status: string }[];
}

export async function insertSettlementPayment(
  secret: string,
  reservationId: string,
  row: Record<string, unknown>,
): Promise<{ id?: string; status?: string; amountCents?: number; skipped?: boolean }> {
  const { data, error } = await anonDb().rpc("insert_settlement_payment", {
    p_secret: secret,
    p_reservation_id: reservationId,
    p_row: row,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
  return (data ?? {}) as { id?: string; status?: string; amountCents?: number; skipped?: boolean };
}

export async function saveSentCharge(secret: string, row: Record<string, unknown>): Promise<void> {
  const { error } = await anonDb().rpc("save_sent_charge", { p_secret: secret, p_row: row });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function claimChargeResend(paymentId: string): Promise<
  | { claimed: true; previousExpires: string | null }
  | { claimed: false; reason: "paid" | "still_open" | "missing" }
> {
  const db = await sessionClient();
  const { data, error } = await db.rpc("claim_charge_resend", { p_payment_id: paymentId });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
  const body = (data ?? {}) as { claimed?: boolean; reason?: string; previous?: string | null };
  if (body.claimed) return { claimed: true, previousExpires: body.previous ?? null };
  const reason = body.reason === "paid" || body.reason === "missing" ? body.reason : "still_open";
  return { claimed: false, reason };
}

export async function releaseChargeResend(
  paymentId: string,
  previousExpires: string | null,
  expectedTransactionId: string | null,
): Promise<void> {
  const db = await sessionClient();
  const { error } = await db.rpc("release_charge_resend", {
    p_payment_id: paymentId,
    p_previous: previousExpires,
    p_expected_transaction_id: expectedTransactionId,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function saveReplacedCharge(input: {
  paymentId: string;
  transactionId: string;
  codiId: string | null;
  numRef: string;
  expiresAt: string;
}): Promise<void> {
  const db = await sessionClient();
  const { error } = await db.rpc("save_replaced_charge", {
    p_payment_id: input.paymentId,
    p_transaction_id: input.transactionId,
    p_codi_id: input.codiId,
    p_num_ref: input.numRef,
    p_expires_at: input.expiresAt,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function savePaymentQr(input: {
  paymentId: string;
  qrId: string;
  qrString: string;
  qrImage: string;
  expiresAt: string;
}): Promise<void> {
  const db = await sessionClient();
  const { error } = await db.rpc("save_payment_qr", {
    p_payment_id: input.paymentId,
    p_qr_id: input.qrId,
    p_qr_string: input.qrString,
    p_qr_image: input.qrImage,
    p_expires_at: input.expiresAt,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function markBankAccountActive(secret: string, bankAccountId: string): Promise<void> {
  const { error } = await anonDb().rpc("mark_bank_account_active", {
    p_secret: secret,
    p_bank_account_id: bankAccountId,
  });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function insertFlowNotices(secret: string, rows: unknown[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await anonDb().rpc("insert_flow_notices", { p_secret: secret, p_rows: rows });
  if (error) {
    const wrapped = new Error(error.message) as Error & { code?: string };
    wrapped.code = error.code;
    throw wrapped;
  }
}

export async function expireRemote(now: string): Promise<string[]> {
  const { data, error } = await adminDb().rpc("expire_due_claims", { p_now: now });
  if (error) throw new Error(error.message);
  return ((data ?? []) as { reservation_id: string }[]).map((row) => row.reservation_id);
}

