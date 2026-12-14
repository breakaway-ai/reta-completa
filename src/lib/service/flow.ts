import { accountCanReceive, chargeAmountCents, claimWindowSeconds, dataMode, demoBankAccountId, hasServiceRole, outboundBankAccountId, paymentMode, peyMode, requirePeyWebhookSecret } from "@/lib/env";
import { applyToState, ensureAnnouncements, expireDue } from "@/lib/domain/apply";
import { addSeconds, buildConcept, buildNumRef } from "@/lib/domain/concept";
import { clabeLengthError, normalizeClabe } from "@/lib/domain/clabe";
import type { Attempt, CodiStatus, Data, FlowResult, IncomingPayment, PayMode, Payment, Sport, User } from "@/lib/domain/model";
import { releaseIfConflict, slotTaken } from "@/lib/domain/slot";
import { ownerSettlementCents, rosterOtherCount, rosterShares, sharePayee } from "@/lib/domain/share";
import { toPhone10 } from "@/lib/domain/phone";
import { clabeView, mapCodiStatus, needsClabeRegistration, readBankAccountUpdate, type ClabeView } from "@/lib/pey/account";
import { CHARGE_TTL_SECONDS, createPush, createQr, getBankAccount, getQrTransactions, getTransaction, PeyError, registerBankAccount, type PeyTransaction } from "@/lib/pey/client";
import { eventForPaid, findPaidCharge, openCharges } from "@/lib/pey/reconcile";
import { renderQr } from "@/lib/pey/qr-image";
import { verifyPeyWebhook } from "@/lib/pey/webhook";
import { withData } from "@/lib/data/store";

export class AppError extends Error {}

const MAX_ATTEMPTS = 8;

function freshNumRef(data: Data): string {
  const used = new Set<string>([
    ...data.payments.map((payment) => payment.numRef),
    ...data.attempts.map((attempt) => attempt.numRef),
  ]);
  for (let i = 0; i < 8; i++) {
    const numRef = buildNumRef();
    if (!used.has(numRef)) return numRef;
  }
  return buildNumRef();
}

function chargeBase(payment: Payment) {
  return {
    amountCents: payment.chargeCents,
    concept: payment.concept,
    numRef: payment.numRef,
    metadata: {
      paymentId: payment.id,
      reservationId: payment.reservationId,
      ...(payment.playerId ? { playerId: payment.playerId } : {}),
    },
    ...(outboundBankAccountId(payment.bankAccountId) ? { bankAccountId: outboundBankAccountId(payment.bankAccountId) } : {}),
  };
}

/** Push only. A failure here must not block the QR button. */
async function attachPush(payment: Payment, phone10: string) {
  const push = await createPush({ ...chargeBase(payment), phone10 });
  payment.peyTransactionId = push.transactionId;
  payment.peyCodiId = push.codiId;
  payment.status = "sent";
  payment.chargeExpiresAt = addSeconds(new Date().toISOString(), CHARGE_TTL_SECONDS);
}

export function pushFailureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (error instanceof PeyError && (error.type === "CREATE_CODI_PN_ERROR" || /banxico|registrad/i.test(message))) {
    return "No pudimos mandar la notificación. Ese celular no está en CoDi.";
  }
  return "No pudimos mandar la notificación a tu celular.";
}

export function paymentHint(
  payment: Pick<Payment, "status" | "peyTransactionId" | "qrImage" | "chargeExpiresAt">,
  now = new Date().toISOString(),
): string | null {
  if (payment.status === "paid" || payment.status === "covered") return null;
  if (qrStillShown(payment, now)) return null;
  if (!payment.peyTransactionId) {
    if (payment.status === "pending") return null;
    return "No pudimos mandar la notificación a tu celular. Genera el código y págala desde la app del banco.";
  }
  if (payment.chargeExpiresAt && payment.chargeExpiresAt <= now) {
    return "La notificación ya caducó. Reenvíala o paga con el código.";
  }
  return "Te mandamos la notificación. Si no te llega, paga con el código.";
}

/** A code is only shown while its charge can still be paid. */
export function qrStillShown(
  payment: Pick<Payment, "qrImage" | "chargeExpiresAt">,
  now = new Date().toISOString(),
): boolean {
  if (!payment.qrImage) return false;
  if (payment.chargeExpiresAt && payment.chargeExpiresAt <= now) return false;
  return true;
}

/**
 * A new push is allowed only when no earlier charge can still be paid.
 * A missing expiry plus a pey id counts as still open: we don't know that it died.
 */
export function replacementAllowed(
  payment: Pick<Payment, "status" | "peyTransactionId" | "peyQrId" | "chargeExpiresAt">,
  now: string,
): "paid" | "still_open" | "ready" {
  if (payment.status === "paid" || payment.status === "covered" || payment.status === "refund_due") return "paid";
  const liveInstrument = Boolean(payment.peyTransactionId || payment.peyQrId);
  if (liveInstrument && (!payment.chargeExpiresAt || payment.chargeExpiresAt > now)) return "still_open";
  return "ready";
}

/** Registers the person's own CLABE. Charges still use the demo account when that env is set. */
export async function registerPersonClabe(input: { userId: string; name: string; clabe: string }): Promise<{ id: string; codiStatus: CodiStatus }> {
  if (peyMode() === "mock") return { id: `mock_ba_${input.userId}`, codiStatus: "active" };
  try {
    const account = await registerBankAccount({
      alias: (input.name.trim() || "Capitán").slice(0, 40),
      name: (input.name.trim() || "Capitán").slice(0, 80),
      clabe: input.clabe,
    });
    return { id: account.id, codiStatus: mapCodiStatus(account.codiStatus) };
  } catch (error) {
    if (error instanceof PeyError) throw new AppError("El banco no aceptó esa CLABE. Revisa los 18 dígitos.");
    throw new AppError("No se pudo registrar la CLABE. Intenta otra vez.");
  }
}

/** Live sync with pey when we already know the bank-account id (GET /bank-account/{id}). */
async function syncClabeStatusFromPey(userId: string, peyBankAccountId: string | null, status: CodiStatus): Promise<CodiStatus> {
  if (peyMode() === "mock" || !peyBankAccountId || status === "active") return status;
  try {
    const account = await getBankAccount(peyBankAccountId);
    const next = mapCodiStatus(account.codiStatus);
    if (next !== status) {
      await withData((data) => {
        const row = data.users.find((item) => item.id === userId);
        if (row) row.codiStatus = next;
      });
      return next;
    }
  } catch (error) {
    console.error("[pey] no se pudo consultar la CLABE", { bankAccountId: peyBankAccountId, error });
  }
  return status;
}

export async function saveCaptainClabe(userId: string, clabe: string, name: string, previous: { clabe: string | null; peyBankAccountId: string | null; codiStatus: CodiStatus }): Promise<{ id: string; codiStatus: CodiStatus }> {
  if (!needsClabeRegistration({ previousClabe: previous.clabe, nextClabe: clabe, peyBankAccountId: previous.peyBankAccountId })) {
    const codiStatus = await syncClabeStatusFromPey(userId, previous.peyBankAccountId, previous.codiStatus);
    return { id: previous.peyBankAccountId ?? "", codiStatus };
  }
  const account = await registerPersonClabe({ userId, name, clabe });
  await withData((data) => {
    const row = data.users.find((user) => user.id === userId);
    if (!row) throw new AppError("No encontramos tu cuenta.");
    row.clabe = clabe;
    row.peyBankAccountId = account.id;
    row.codiStatus = account.codiStatus;
  });
  return account;
}

const CLABE_ERROR = "El banco no pudo activar esta CLABE. Prueba con otra.";

export async function refreshClabeStatus(user: User): Promise<{ view: ClabeView; detail: string | null }> {
  if (!user.clabe) return { view: "none", detail: null };
  if (peyMode() === "mock") return { view: "active", detail: null };
  const status = await syncClabeStatusFromPey(user.id, user.peyBankAccountId, user.codiStatus);
  return {
    view: clabeView({ clabe: user.clabe, codiStatus: status, mock: false }),
    detail: status === "error" ? CLABE_ERROR : null,
  };
}

export async function openBankAccount(input: { alias: string; name: string; clabe: string; existingId: string | null }) {
  const demo = demoBankAccountId();
  if (demo) return { id: demo, codiStatus: "active" as const };
  if (input.existingId && peyMode() === "mock") {
    return { id: input.existingId, codiStatus: "active" as const };
  }
  const account = await registerBankAccount(input);
  const status = account.codiStatus === "ACTIVE" ? "active" : account.codiStatus === "ERROR" ? "error" : "pending";
  return { id: account.id, codiStatus: status as "active" | "pending" | "error" };
}

export type CreateRetaInput = {
  captain: User;
  courtId: string;
  startsAt: string;
  totalCents: number;
  depositCents: number;
  teamName: string;
  players: { name: string; phone10: string; email: string | null }[];
  paymentMode: PayMode;
  captainClabe: string | null;
};

export async function createReta(input: CreateRetaInput): Promise<string> {
  try {
    rosterShares(input.totalCents, input.depositCents, input.players, input.captain.phone10);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "No se pudo calcular la parte de cada quien.");
  }
  const clabeRaw = input.captainClabe ?? "";
  const tooLong = clabeLengthError(clabeRaw);
  if (tooLong) throw new AppError(tooLong);
  const clabe = input.paymentMode === "captain" ? normalizeClabe(clabeRaw) : normalizeClabe(clabeRaw) ?? input.captain.clabe;
  if (input.paymentMode === "captain" && !clabe) {
    throw new AppError("En este modo necesitamos tu CLABE: ahí llegan las partes del equipo.");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  let depositId = "";
  let savedStatus = input.captain.codiStatus;
  if (clabe && needsClabeRegistration({ previousClabe: input.captain.clabe, nextClabe: clabe, peyBankAccountId: input.captain.peyBankAccountId })) {
    const account = await saveCaptainClabe(input.captain.id, clabe, input.captain.name, input.captain);
    savedStatus = account.codiStatus;
  }
  if (input.paymentMode === "captain" && savedStatus !== "active") {
    throw new AppError(
      savedStatus === "error"
        ? "Tu CLABE no pasó la revisión del banco. Cámbiala en Perfil."
        : "Tu cuenta todavía está en revisión. Elige que le paguen al dueño o espera a que active tu CLABE.",
    );
  }
  await withData((data) => {
    const court = data.courts.find((item) => item.id === input.courtId && item.active);
    if (!court) throw new AppError("Esa cancha no está disponible.");
    const endsAt = addSeconds(input.startsAt, 3600);
    if (slotTaken(data, court.id, input.startsAt, endsAt)) {
      throw new AppError("Esa hora ya está apartada o confirmada.");
    }
    if (peyMode() === "live" && !accountCanReceive(court.codiStatus)) {
      throw new AppError("La cancha todavía no tiene lista la cuenta que recibe el apartado.");
    }
    const captain = data.users.find((user) => user.id === input.captain.id);
    if (!captain) throw new AppError("No encontramos tu cuenta.");
    if (input.captain.phone10) captain.phone10 = input.captain.phone10;
    if (clabe) captain.clabe = clabe;
    const teamId = crypto.randomUUID();
    data.teams.push({ id: teamId, name: input.teamName.trim(), captainId: captain.id, createdAt: now });
    const playerIds: string[] = [];
    for (const player of input.players) {
      const playerId = crypto.randomUUID();
      data.players.push({
        id: playerId,
        name: player.name.trim(),
        phone10: player.phone10,
        email: player.email,
        createdBy: captain.id,
        createdAt: now,
      });
      data.members.push({ teamId, playerId });
      playerIds.push(playerId);
    }
    data.reservations.push({
      id,
      teamId,
      courtId: court.id,
      captainId: captain.id,
      startsAt: input.startsAt,
      endsAt,
      totalCents: input.totalCents,
      depositCents: input.depositCents,
      playerCount: input.players.length,
      paymentMode: input.paymentMode,
      status: "draft",
      claimExpiresAt: null,
      claimedAt: null,
      confirmedAt: null,
      failedAt: null,
      sharesIssuedAt: null,
      createdAt: now,
    });
    depositId = crypto.randomUUID();
    data.payments.push({
      id: depositId,
      reservationId: id,
      playerId: null,
      kind: "deposit",
      amountCents: input.depositCents,
      chargeCents: chargeAmountCents(input.depositCents),
      status: "pending",
      payee: "owner",
      numRef: freshNumRef(data),
      concept: buildConcept(input.startsAt, input.teamName),
      peyTransactionId: null,
      peyCodiId: null,
      peyQrId: null,
      qrString: null,
      qrImage: null,
      bankAccountId: outboundBankAccountId(court.peyBankAccountId) ?? null,
      payerClabe: null,
      trackingKey: null,
      datePaid: null,
      chargeExpiresAt: null,
      attempt: 0,
      createdAt: now,
    });
  });
  try {
    await sendPayment(depositId, input.captain.phone10);
  } catch (error) {
    console.error("[reta] el apartado no salió a la primera", error);
  }
  return id;
}

async function sendPayment(paymentId: string, phone10: string | null, opts?: { replaceExpired?: boolean }): Promise<boolean> {
  const snapshot = await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment || payment.status === "paid" || payment.status === "covered" || payment.status === "refund_due") return null;
    return structuredClone(payment);
  });
  if (!snapshot) return false;
  const draft = structuredClone(snapshot);
  draft.numRef = snapshot.numRef || buildNumRef();
  if (opts?.replaceExpired) {
    draft.qrImage = null;
    draft.qrString = null;
  }
  try {
    if (!phone10) throw new PeyError(400, "NO_PHONE", "Falta el celular para la notificación.");
    await attachPush(draft, phone10);
  } catch (error) {
    const message = pushFailureMessage(error);
    await withData((data) => {
      const payment = data.payments.find((item) => item.id === paymentId);
      if (payment && payment.status === "pending") payment.status = "expired";
      data.notices.push({
        id: crypto.randomUUID(),
        reservationId: snapshot.reservationId,
        kind: `charge_error_${paymentId}`,
        audience: "captain",
        phone10,
        channel: "in_app",
        body: message,
        createdAt: new Date().toISOString(),
      });
    });
    throw new AppError(message);
  }
  await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment) return;
    const attemptId = crypto.randomUUID();
    data.attempts.push({
      id: attemptId,
      paymentId,
      transactionId: draft.peyTransactionId,
      qrId: opts?.replaceExpired ? null : draft.peyQrId,
      numRef: draft.numRef,
      expiresAt: draft.chargeExpiresAt,
      createdAt: new Date().toISOString(),
    });
    payment.peyTransactionId = draft.peyTransactionId;
    payment.peyCodiId = draft.peyCodiId;
    payment.peyQrId = draft.peyQrId;
    payment.qrString = draft.qrString;
    payment.qrImage = draft.qrImage;
    payment.status = "sent";
    payment.chargeExpiresAt = draft.chargeExpiresAt;
    payment.attempt = (payment.attempt ?? 0) + 1;
    payment.numRef = draft.numRef;
  });
  return true;
}

export async function generatePaymentQr(paymentId: string) {
  const payment = await withData((data) => structuredClone(data.payments.find((item) => item.id === paymentId) ?? null));
  if (!payment) throw new AppError("No encontramos el cobro.");
  if (payment.status === "paid" || payment.status === "covered" || payment.status === "refund_due") return;
  if (payment.qrImage && payment.peyQrId) return;
  let qr: Awaited<ReturnType<typeof createQr>>;
  try {
    qr = await createQr({ ...chargeBase(payment), numRef: buildNumRef() });
  } catch (error) {
    if (error instanceof PeyError) throw new AppError("No se pudo generar el código. Intenta otra vez.");
    throw new AppError("No se pudo generar el código. Intenta otra vez.");
  }
  const png = (await renderQr(qr.qrString)) ?? (qr.qrImageBase64 ? Buffer.from(qr.qrImageBase64, "base64") : null);
  const image = png ? png.toString("base64") : qr.qrImageBase64;
  if (!image) throw new AppError("El código se creó, pero no pudimos mostrarlo. Intenta otra vez.");
  const expiresAt = addSeconds(new Date().toISOString(), CHARGE_TTL_SECONDS);
  if (dataMode() !== "supabase") {
    await withData((data) => {
      const row = data.payments.find((item) => item.id === paymentId);
      if (!row || row.status === "paid" || row.status === "covered") return;
      row.peyQrId = qr.qrId;
      row.qrString = qr.qrString;
      row.qrImage = image;
      row.chargeExpiresAt = expiresAt;
      if (row.status === "pending" || row.status === "expired") row.status = "sent";
      data.attempts.push({
        id: crypto.randomUUID(),
        paymentId,
        transactionId: row.peyTransactionId,
        qrId: qr.qrId,
        numRef: row.numRef,
        expiresAt,
        createdAt: new Date().toISOString(),
      });
    });
    return;
  }
  const remote = await import("@/lib/data/remote");
  try {
    await remote.savePaymentQr({
      paymentId,
      qrId: qr.qrId,
      qrString: qr.qrString,
      qrImage: image,
      expiresAt,
    });
  } catch (error) {
    const secret = reconcileSecret();
    if (!secret || !remote.secretDenied(error)) {
      throw new AppError("No se pudo guardar el código. Intenta otra vez.");
    }
    await remote.saveSentCharge(secret, {
      paymentId,
      status: "sent",
      peyTransactionId: payment.peyTransactionId,
      peyQrId: qr.qrId,
      qrString: qr.qrString,
      qrImage: image,
      bankAccountId: outboundBankAccountId(payment.bankAccountId) ?? null,
      chargeExpiresAt: expiresAt,
      numRef: payment.numRef,
      attempt: (payment.attempt ?? 0) + 1,
      attemptId: crypto.randomUUID(),
    });
  }
}

const RESEND_LOCK_SECONDS = 60;

async function lookupUnpaid(payment: Payment, attempts: Pick<Attempt, "transactionId" | "qrId">[] = []): Promise<PeyTransaction | null> {
  if (peyMode() !== "live") return null;
  const pushIds = new Set<string>();
  for (const id of [payment.peyTransactionId, ...attempts.map((attempt) => attempt.transactionId)]) {
    if (id && !id.startsWith("mock_")) pushIds.add(id);
  }
  for (const id of pushIds) {
    const transaction = await getTransaction(id);
    if (transaction.status === "PAID") return transaction;
  }
  const qrIds = new Set<string>();
  for (const id of [payment.peyQrId, ...attempts.map((attempt) => attempt.qrId)]) {
    if (id && !id.startsWith("mock_")) qrIds.add(id);
  }
  for (const qrId of qrIds) {
    const items = await getQrTransactions(qrId);
    const paid = items.find((item) => item.status === "PAID");
    if (paid) return paid;
  }
  return null;
}

export async function resendCharge(paymentId: string): Promise<"resent" | "still_open" | "paid"> {
  const now = new Date().toISOString();
  const loaded = await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment) return null;
    const phone =
      payment.kind === "deposit"
        ? data.users.find((user) => user.id === data.reservations.find((item) => item.id === payment.reservationId)?.captainId)?.phone10 ?? null
        : data.players.find((player) => player.id === payment.playerId)?.phone10 ?? null;
    return {
      payment: structuredClone(payment),
      phone,
      attempts: structuredClone(data.attempts.filter((attempt) => attempt.paymentId === payment.id)),
    };
  });
  if (!loaded) throw new AppError("No encontramos el cobro.");
  const decision = replacementAllowed(loaded.payment, now);
  if (decision === "paid") return "paid";
  if (decision === "still_open") {
    const hit = await lookupUnpaid(loaded.payment, loaded.attempts);
    if (hit) {
      await persistConfirmed(eventForPaid(loaded.payment, hit, loaded.attempts), now);
      return "paid";
    }
    return "still_open";
  }
  const hit = await lookupUnpaid(loaded.payment, loaded.attempts);
  if (hit) {
    await persistConfirmed(eventForPaid(loaded.payment, hit, loaded.attempts), now);
    return "paid";
  }
  if (dataMode() === "supabase") return resendOnSupabase(loaded.payment, loaded.phone, loaded.attempts);
  return resendInMemory(paymentId, loaded.phone, loaded.payment.peyTransactionId, now);
}

async function resendInMemory(
  paymentId: string,
  phone: string | null,
  previousTransactionId: string | null,
  now: string,
): Promise<"resent" | "still_open" | "paid"> {
  const claimed = await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment) return { ok: false as const, reason: "paid" as const, previousExpires: null, previousNumRef: null };
    const gate = replacementAllowed(payment, new Date().toISOString());
    if (gate !== "ready") return { ok: false as const, reason: gate, previousExpires: payment.chargeExpiresAt, previousNumRef: payment.numRef };
    const previousExpires = payment.chargeExpiresAt;
    const previousNumRef = payment.numRef;
    payment.chargeExpiresAt = addSeconds(now, RESEND_LOCK_SECONDS);
    payment.numRef = freshNumRef(data);
    return { ok: true as const, previousExpires, previousNumRef };
  });
  if (!claimed.ok) return claimed.reason === "paid" ? "paid" : "still_open";
  try {
    const sent = await sendPayment(paymentId, phone, { replaceExpired: true });
    return sent ? "resent" : "paid";
  } catch (error) {
    await withData((data) => {
      const payment = data.payments.find((item) => item.id === paymentId);
      if (!payment || payment.peyTransactionId !== previousTransactionId) return;
      payment.chargeExpiresAt = claimed.previousExpires;
      payment.numRef = claimed.previousNumRef;
    });
    throw error instanceof AppError ? error : new AppError(pushFailureMessage(error));
  }
}

async function resendOnSupabase(
  payment: Payment,
  phone: string | null,
  attempts: Pick<Attempt, "transactionId" | "qrId">[],
): Promise<"resent" | "still_open" | "paid"> {
  const remote = await import("@/lib/data/remote");
  const claim = await remote.claimChargeResend(payment.id);
  if (!claim.claimed) {
    if (claim.reason === "missing") throw new AppError("No encontramos el cobro.");
    return claim.reason === "paid" ? "paid" : "still_open";
  }
  const draft = structuredClone(payment);
  draft.numRef = buildNumRef();
  draft.qrImage = null;
  draft.qrString = null;
  try {
    const again = await lookupUnpaid(payment, attempts);
    if (again) {
      await remote.releaseChargeResend(payment.id, claim.previousExpires, payment.peyTransactionId);
      await persistConfirmed(eventForPaid(payment, again, attempts), new Date().toISOString());
      return "paid";
    }
    if (!phone) throw new PeyError(400, "NO_PHONE", "Falta el celular para la notificación.");
    await attachPush(draft, phone);
    if (!draft.peyTransactionId || !draft.chargeExpiresAt) throw new AppError("La notificación no se creó.");
    await remote.saveReplacedCharge({
      paymentId: payment.id,
      transactionId: draft.peyTransactionId,
      codiId: draft.peyCodiId,
      numRef: draft.numRef,
      expiresAt: draft.chargeExpiresAt,
    });
    return "resent";
  } catch (error) {
    try {
      await remote.releaseChargeResend(payment.id, claim.previousExpires, payment.peyTransactionId);
    } catch (releaseError) {
      console.error("[reta] no se pudo soltar el reenvío", releaseError);
    }
    if (!payment.peyTransactionId) {
      await withData((data) => {
        const row = data.payments.find((item) => item.id === payment.id);
        if (row && !row.peyTransactionId && (row.status === "pending" || row.status === "sent")) row.status = "expired";
      });
    }
    throw error instanceof AppError ? error : new AppError(pushFailureMessage(error));
  }
}

function reconcileSecret(): string | null {
  try {
    return requirePeyWebhookSecret();
  } catch {
    return null;
  }
}

async function persistConfirmed(event: IncomingPayment, now: string): Promise<{ result: FlowResult; reservationId: string | null }> {
  if (dataMode() !== "supabase") {
    let reservationId: string | null = null;
    let result: FlowResult = "ignored";
    await withData((data) => {
      const next = applyToState(data, event, now, claimWindowSeconds());
      if (next.data !== data) {
        data.users = next.data.users;
        data.players = next.data.players;
        data.teams = next.data.teams;
        data.members = next.data.members;
        data.courts = next.data.courts;
        data.reservations = next.data.reservations;
        data.payments = next.data.payments;
        data.attempts = next.data.attempts;
        data.penalties = next.data.penalties;
        data.payouts = next.data.payouts;
        data.events = next.data.events;
        data.applied = next.data.applied;
        data.notices = next.data.notices;
      }
      result = next.result;
      reservationId =
        next.data.payments.find((item) => item.id === event.paymentId)?.reservationId ??
        next.data.payments.find((item) => item.peyTransactionId === event.transactionId)?.reservationId ??
        null;
    });
    return { result, reservationId };
  }
  const remote = await import("@/lib/data/remote");
  if (hasServiceRole()) return remote.applyRemote(event, now);
  const secret = reconcileSecret();
  if (secret) {
    try {
      return await remote.applyTrustedRemote(event, secret, now);
    } catch (error) {
      if (!remote.secretDenied(error)) throw error;
    }
  }
  return remote.applyRemote(event, now);
}

async function announceReservation(reservationId: string, now: string) {
  if (dataMode() !== "supabase" || hasServiceRole()) {
    await withData((data) => ensureAnnouncements(data, reservationId, now));
    return;
  }
  const secret = reconcileSecret();
  const remote = await import("@/lib/data/remote");
  if (secret) {
    try {
      const context = await remote.chargeContext(secret, reservationId);
      const data = contextAsData(context);
      const copy = structuredClone(data);
      ensureAnnouncements(copy, reservationId, now);
      const added = copy.notices.filter(
        (notice) => !data.notices.some((item) => item.kind === notice.kind && item.channel === notice.channel && item.phone10 === notice.phone10),
      );
      await remote.insertFlowNotices(secret, added);
      return;
    } catch (error) {
      if (!remote.secretDenied(error)) console.error("[pey] no se pudieron guardar los avisos", error);
    }
  }
  try {
    await withData((data) => ensureAnnouncements(data, reservationId, now));
  } catch (error) {
    console.error("[pey] los avisos no se guardaron con la sesión", error);
  }
}

function contextAsData(context: import("@/lib/data/remote").ChargeContext): Data {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: context.captain.id,
        role: "captain",
        name: context.captain.name,
        email: null,
        phone10: context.captain.phone10,
        passwordHash: null,
        passwordSalt: null,
        clabe: null,
        peyBankAccountId: context.captain.peyBankAccountId,
        codiStatus: context.captain.codiStatus,
        createdAt: now,
      },
      {
        id: context.owner.id,
        role: "owner",
        name: context.owner.name,
        email: null,
        phone10: context.owner.phone10,
        passwordHash: null,
        passwordSalt: null,
        clabe: context.court.clabe,
        peyBankAccountId: null,
        codiStatus: "pending",
        createdAt: now,
      },
    ],
    players: context.players.map((player) => ({ ...player, createdBy: context.reservation.captainId, createdAt: now })),
    teams: [{ id: context.reservation.teamId, name: context.teamName, captainId: context.captain.id, createdAt: now }],
    members: context.players.map((player) => ({ teamId: context.reservation.teamId, playerId: player.id })),
    courts: [
      {
        id: context.court.id,
        ownerId: context.owner.id,
        name: context.court.name,
        venue: "",
        sport: "futbol",
        label: null,
        hourlyPriceCents: context.reservation.totalCents,
        depositCents: context.reservation.depositCents,
        availability: null,
        opensHour: 8,
        closesHour: 22,
        clabe: context.court.clabe,
        peyBankAccountId: context.court.peyBankAccountId,
        codiStatus: "active",
        active: true,
        createdAt: now,
      },
    ],
    reservations: [
      {
        id: context.reservation.id,
        teamId: context.reservation.teamId,
        courtId: context.reservation.courtId,
        captainId: context.reservation.captainId,
        startsAt: context.reservation.startsAt,
        endsAt: context.reservation.startsAt,
        totalCents: context.reservation.totalCents,
        depositCents: context.reservation.depositCents,
        playerCount: context.players.length,
        paymentMode: context.reservation.paymentMode,
        status: context.reservation.status as Data["reservations"][number]["status"],
        claimExpiresAt: null,
        claimedAt: null,
        confirmedAt: null,
        failedAt: null,
        sharesIssuedAt: context.reservation.sharesIssuedAt,
        createdAt: now,
      },
    ],
    payments: context.payments.map((payment) => ({
      id: payment.id,
      reservationId: context.reservation.id,
      playerId: payment.playerId,
      kind: payment.kind === "deposit" ? "deposit" : payment.kind === "settlement" ? "settlement" : "share",
      amountCents: payment.amountCents,
      chargeCents: payment.amountCents,
      status: payment.status as Payment["status"],
      payee: "captain",
      numRef: "0",
      concept: "",
      peyTransactionId: null,
      peyCodiId: null,
      peyQrId: null,
      qrString: null,
      qrImage: null,
      bankAccountId: null,
      payerClabe: null,
      trackingKey: null,
      datePaid: null,
      chargeExpiresAt: null,
      attempt: 0,
      createdAt: now,
    })),
    attempts: [],
    penalties: [],
    payouts: [],
    events: [],
    applied: [],
    notices: [],
  };
}

async function afterConfirmed(applied: { result: FlowResult; reservationId: string | null }, now: string) {
  if (!applied.reservationId) return;
  await announceReservation(applied.reservationId, now);
  if (applied.result === "deposit_claimed") await issueShares(applied.reservationId);
  if (applied.result === "confirmed") await issueSettlement(applied.reservationId);
}

type SettlementIssue = { settlementId: string; captainPhone: string | null; send: boolean } | null;

/** First CoDi push only: pending, never attempted, no pey transaction yet. */
export function settlementShouldSend(payment: Pick<Payment, "status" | "attempt" | "peyTransactionId">): boolean {
  if (payment.status !== "pending") return false;
  if (payment.attempt !== 0) return false;
  if (payment.peyTransactionId) return false;
  return true;
}

export async function issueSettlement(reservationId: string): Promise<void> {
  let issued: SettlementIssue = null;
  if (dataMode() === "supabase" && !hasServiceRole()) {
    const secret = reconcileSecret();
    if (secret) {
      try {
        issued = await issueSettlementViaSecret(reservationId, secret);
      } catch (error) {
        const { secretDenied } = await import("@/lib/data/remote");
        if (!secretDenied(error)) throw error;
      }
    }
  }
  if (!issued) issued = await issueSettlementInSession(reservationId);
  if (!issued?.settlementId || !issued.send) return;
  try {
    await sendPayment(issued.settlementId, issued.captainPhone);
  } catch (error) {
    console.error(`[reta] el cierre no salió a la primera en ${reservationId}`, error);
  }
}

async function issueSettlementViaSecret(reservationId: string, secret: string): Promise<SettlementIssue> {
  const remote = await import("@/lib/data/remote");
  const context = await remote.chargeContext(secret, reservationId);
  if (context.reservation.status !== "confirmed") return null;
  const existing = context.payments.find((payment) => payment.kind === "settlement");
  if (existing) {
    if (existing.status === "paid" || existing.status === "covered") return null;
    return {
      settlementId: existing.id,
      captainPhone: context.captain.phone10,
      send: settlementShouldSend({
        status: existing.status as Payment["status"],
        attempt: existing.attempt ?? 0,
        peyTransactionId: existing.peyTransactionId ?? null,
      }),
    };
  }
  const paymentId = crypto.randomUUID();
  const concept = buildConcept(context.reservation.startsAt, context.teamName);
  const bank = outboundBankAccountId(context.court.peyBankAccountId) ?? null;
  const amountHint = ownerSettlementCents(
    context.reservation.totalCents,
    context.reservation.depositCents,
    rosterOtherCount(
      context.players,
      context.captain.phone10,
      context.shares.length,
      context.shares.filter((share) => share.status === "covered").length,
      context.reservation.playerCount,
    ),
    context.reservation.paymentMode,
    context.captain.codiStatus ?? "pending",
  );
  const created = await remote.insertSettlementPayment(secret, reservationId, {
    id: paymentId,
    chargeCents: chargeAmountCents(amountHint),
    numRef: buildNumRef(),
    concept,
    bankAccountId: bank,
  });
  if (created.skipped || !created.id) return null;
  if (created.status === "paid" || created.status === "covered") return null;
  return { settlementId: created.id, captainPhone: context.captain.phone10, send: true };
}

async function issueSettlementInSession(reservationId: string): Promise<SettlementIssue> {
  let settlementId = "";
  let captainPhone: string | null = null;
  let send = false;
  await withData((data) => {
    const reservation = data.reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "confirmed") return;
    const captain = data.users.find((user) => user.id === reservation.captainId);
    const court = data.courts.find((item) => item.id === reservation.courtId);
    const team = data.teams.find((item) => item.id === reservation.teamId);
    if (!captain || !court) return;
    const members = data.members.filter((member) => member.teamId === reservation.teamId);
    const players = members
      .map((member) => data.players.find((player) => player.id === member.playerId))
      .filter((player): player is NonNullable<typeof player> => !!player);
    const shares = data.payments.filter((payment) => payment.reservationId === reservationId && payment.kind === "share");
    const amount = ownerSettlementCents(
      reservation.totalCents,
      reservation.depositCents,
      rosterOtherCount(
        players,
        captain.phone10,
        shares.length,
        shares.filter((payment) => payment.status === "covered").length,
        reservation.playerCount,
      ),
      reservation.paymentMode,
      captain.codiStatus,
    );
    const name = team?.name ?? "Reta";
    let payout = data.payouts.find((item) => item.reservationId === reservationId);
    if (!payout) {
      payout = {
        id: `pay_${reservationId}`,
        reservationId,
        amountCents: amount,
        reference: name,
        payeeClabe: court.clabe,
        status: amount <= 0 ? "not_required" : "pending",
        createdAt: new Date().toISOString(),
        paidAt: null,
      };
      data.payouts.push(payout);
    } else {
      payout.amountCents = amount;
      if (amount <= 0 && payout.status === "pending") payout.status = "not_required";
    }
    if (amount <= 0 || payout.status === "paid" || payout.status === "not_required") return;
    const existing = data.payments.find((payment) => payment.reservationId === reservationId && payment.kind === "settlement");
    if (existing) {
      if (existing.status !== "paid" && existing.status !== "covered") {
        settlementId = existing.id;
        captainPhone = captain.phone10;
        send = settlementShouldSend(existing);
      }
      return;
    }
    settlementId = crypto.randomUUID();
    const now = new Date().toISOString();
    data.payments.push({
      id: settlementId,
      reservationId,
      playerId: null,
      kind: "settlement",
      amountCents: amount,
      chargeCents: chargeAmountCents(amount),
      status: "pending",
      payee: "owner",
      numRef: freshNumRef(data),
      concept: buildConcept(reservation.startsAt, name),
      peyTransactionId: null,
      peyCodiId: null,
      peyQrId: null,
      qrString: null,
      qrImage: null,
      bankAccountId: outboundBankAccountId(court.peyBankAccountId) ?? null,
      payerClabe: null,
      trackingKey: null,
      datePaid: null,
      chargeExpiresAt: null,
      attempt: 0,
      createdAt: now,
    });
    captainPhone = captain.phone10;
    send = true;
  });
  if (!settlementId) return null;
  return { settlementId, captainPhone, send };
}

export async function reconcileReservation(reservationId: string): Promise<void> {
  if (peyMode() !== "live") return;
  const now = new Date().toISOString();
  const pending = await withData((data) =>
    openCharges(data.payments, reservationId).map((payment) => ({
      payment: structuredClone(payment),
      attempts: structuredClone(data.attempts.filter((attempt) => attempt.paymentId === payment.id)),
    })),
  );
  for (const item of pending) {
    try {
      const hit = await findPaidCharge(item.payment, item.attempts);
      if (!hit) continue;
      const applied = await persistConfirmed(eventForPaid(item.payment, hit, item.attempts), now);
      await afterConfirmed(applied, now);
    } catch (error) {
      console.error(`[pey] no se pudo conciliar ${item.payment.id}`, error);
    }
  }
}

export async function issueShares(reservationId: string): Promise<void> {
  if (dataMode() === "supabase" && !hasServiceRole()) {
    const secret = reconcileSecret();
    if (secret) {
      try {
        await issueSharesViaSecret(reservationId, secret);
        return;
      } catch (error) {
        const { secretDenied } = await import("@/lib/data/remote");
        if (!secretDenied(error)) throw error;
      }
    }
  }
  await issueSharesInSession(reservationId);
}

async function issueSharesViaSecret(reservationId: string, secret: string) {
  const remote = await import("@/lib/data/remote");
  const context = await remote.chargeContext(secret, reservationId);
  if (context.reservation.status !== "claimed") return;
  const payee = sharePayee(context.reservation.paymentMode, context.captain.codiStatus ?? "pending");
  const bank =
    outboundBankAccountId(payee === "owner" ? context.court.peyBankAccountId : context.captain.peyBankAccountId) ?? null;
  if (context.shares.length === 0) {
    const assigned = rosterShares(
      context.reservation.totalCents,
      context.reservation.depositCents,
      context.players,
      context.captain.phone10,
    );
    const concept = buildConcept(context.reservation.startsAt, context.teamName);
    const rows = assigned.map(({ player, amountCents, covered }) => {
      return {
        id: crypto.randomUUID(),
        playerId: player.id,
        amountCents,
        chargeCents: chargeAmountCents(amountCents),
        status: covered ? "covered" : "pending",
        payee,
        numRef: freshNumRef({ payments: [], attempts: [] } as unknown as Data),
        concept,
        bankAccountId: bank,
      };
    });
    await remote.insertSharePayments(secret, reservationId, rows);
  }
}

async function issueSharesInSession(reservationId: string): Promise<void> {
  await withData((data) => {
    const reservation = data.reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "claimed") return;
    if (releaseIfConflict(data, reservationId, new Date().toISOString())) return;
    const existing = data.payments.filter((payment) => payment.reservationId === reservationId && payment.kind === "share");
    if (existing.length > 0) {
      if (!reservation.sharesIssuedAt) reservation.sharesIssuedAt = new Date().toISOString();
      return;
    }
    const captain = data.users.find((user) => user.id === reservation.captainId);
    const court = data.courts.find((item) => item.id === reservation.courtId);
    const team = data.teams.find((item) => item.id === reservation.teamId);
    const members = data.members.filter((member) => member.teamId === reservation.teamId);
    const players = members
      .map((member) => data.players.find((player) => player.id === member.playerId))
      .filter((player): player is NonNullable<typeof player> => !!player);
    const assigned = rosterShares(reservation.totalCents, reservation.depositCents, players, captain?.phone10 ?? null);
    const concept = buildConcept(reservation.startsAt, team?.name ?? "Reta");
    const payee = sharePayee(reservation.paymentMode, captain?.codiStatus ?? "pending");
    assigned.forEach(({ player, amountCents, covered }) => {
      const paymentId = crypto.randomUUID();
      data.payments.push({
        id: paymentId,
        reservationId,
        playerId: player.id,
        kind: "share",
        amountCents,
        chargeCents: chargeAmountCents(amountCents),
        status: covered ? "covered" : "pending",
        payee,
        numRef: freshNumRef(data),
        concept,
        peyTransactionId: null,
        peyCodiId: null,
        peyQrId: null,
        qrString: null,
        qrImage: null,
        bankAccountId: outboundBankAccountId(payee === "owner" ? court?.peyBankAccountId : captain?.peyBankAccountId) ?? null,
        payerClabe: null,
        trackingKey: null,
        datePaid: null,
        chargeExpiresAt: null,
        attempt: 0,
        createdAt: new Date().toISOString(),
      });
    });
    reservation.sharesIssuedAt = new Date().toISOString();
  });
}

export async function applyRawWebhook(raw: string, headers: Headers): Promise<{ status: number; body: { result?: string; error?: string } }> {
  let event: ReturnType<typeof verifyPeyWebhook>;
  try {
    event = verifyPeyWebhook(raw, headers);
  } catch {
    return { status: 401, body: { error: "invalid signature" } };
  }
  const accountUpdate = readBankAccountUpdate(event.raw);
  if (accountUpdate) {
    try {
      if (dataMode() === "supabase") {
        const secret = reconcileSecret();
        if (!secret) return { status: 200, body: { result: "accepted" } };
        const remote = await import("@/lib/data/remote");
        await remote.markBankAccountActive(secret, accountUpdate.bankAccountId);
      } else {
        await withData((data) => {
          for (const user of data.users) {
            if (user.peyBankAccountId === accountUpdate.bankAccountId) user.codiStatus = "active";
          }
          for (const court of data.courts) {
            if (court.peyBankAccountId === accountUpdate.bankAccountId) court.codiStatus = "active";
          }
        });
      }
      return { status: 200, body: { result: "account_active" } };
    } catch (error) {
      const { secretDenied } = await import("@/lib/data/remote");
      if (secretDenied(error)) return { status: 200, body: { result: "accepted" } };
      console.error(`[pey] no se pudo activar la cuenta ${accountUpdate.bankAccountId}`, error);
      return { status: 500, body: { error: "processing failed" } };
    }
  }
  try {
    const now = new Date().toISOString();
    const applied = await persistConfirmed(event, now);
    await afterConfirmed(applied, now);
    return { status: 200, body: { result: applied.result } };
  } catch (error) {
    const { secretDenied } = await import("@/lib/data/remote");
    if (secretDenied(error)) {
      console.error(`[pey] firmado pero no se pudo guardar ${event.webhookId}`, error);
      return { status: 200, body: { result: "accepted" } };
    }
    console.error(`[pey] error al procesar ${event.webhookId}`, error);
    return { status: 500, body: { error: "processing failed" } };
  }
}

export async function simulatePayment(paymentId: string) {
  if (peyMode() !== "mock") throw new AppError("La simulación solo existe en modo mock.");
  const { requirePeyWebhookSecret } = await import("@/lib/env");
  const { signedPaymentRequest } = await import("@/lib/pey/sign");
  const payment = await withData((data) => structuredClone(data.payments.find((item) => item.id === paymentId) ?? null));
  if (!payment) throw new AppError("No encontramos el cobro.");
  if (payment.status === "paid" || payment.status === "covered") return;
  const request = signedPaymentRequest(
    {
      kind: payment.peyTransactionId ? "pn" : "qr",
      transactionId: payment.peyTransactionId,
      qrId: payment.peyQrId,
      amountCents: payment.chargeCents,
      paymentId: payment.id,
    },
    requirePeyWebhookSecret(),
  );
  const outcome = await applyRawWebhook(await request.text(), request.headers);
  if (outcome.status >= 400) throw new AppError("No se pudo simular el pago.");
}

export async function expireAndResend(): Promise<{ expired: string[]; resent: number }> {
  const now = new Date().toISOString();
  const expired =
    dataMode() === "supabase" && hasServiceRole()
      ? await import("@/lib/data/remote").then((mod) => mod.expireRemote(now))
      : dataMode() === "supabase"
        ? await import("@/lib/data/remote").then(async (mod) => {
            const mine = await mod.expireMine();
            return mine ?? [];
          })
        : await withData((data) => {
          const next = expireDue(data, now);
          data.reservations = next.data.reservations;
          data.payments = next.data.payments;
          data.penalties = next.data.penalties;
          data.notices = next.data.notices;
          return next.expiredIds;
        });
  if (expired.length > 0) {
    await withData((data) => {
      for (const id of expired) ensureAnnouncements(data, id, now);
    });
  }
  const due: {
    paymentId: string;
    phone10: string;
    previousExpires: string | null;
    attempts: Pick<Attempt, "transactionId" | "qrId">[];
  }[] = [];
  await withData((data) => {
    for (const payment of data.payments) {
      if (payment.kind !== "share" || payment.status !== "sent" || !payment.chargeExpiresAt) continue;
      if (payment.chargeExpiresAt > now || payment.attempt >= MAX_ATTEMPTS) continue;
      const reservation = data.reservations.find((item) => item.id === payment.reservationId);
      if (!reservation || reservation.status !== "claimed") continue;
      const player = data.players.find((item) => item.id === payment.playerId);
      if (!player) continue;
      due.push({
        paymentId: payment.id,
        phone10: player.phone10,
        previousExpires: payment.chargeExpiresAt,
        attempts: data.attempts
          .filter((attempt) => attempt.paymentId === payment.id)
          .map((attempt) => ({ transactionId: attempt.transactionId, qrId: attempt.qrId })),
      });
    }
  });
  let resent = 0;
  for (const item of due) {
    const payment = await withData((data) => structuredClone(data.payments.find((row) => row.id === item.paymentId) ?? null));
    if (!payment || payment.status === "paid" || payment.status === "covered") continue;
    try {
      const hit = await lookupUnpaid(payment, item.attempts);
      if (hit) {
        await persistConfirmed(eventForPaid(payment, hit, item.attempts), now);
        continue;
      }
    } catch (error) {
      console.error(`[pey] no se pudo consultar ${item.paymentId}`, error);
      continue;
    }
    if (dataMode() === "supabase") {
      const remote = await import("@/lib/data/remote");
      let claim: Awaited<ReturnType<typeof remote.claimChargeResend>>;
      try {
        claim = await remote.claimChargeResend(item.paymentId);
      } catch (error) {
        console.error(`[reta] no se pudo tomar el reenvío ${item.paymentId}`, error);
        continue;
      }
      if (!claim.claimed) continue;
      try {
        await withData((data) => {
          const row = data.payments.find((entry) => entry.id === item.paymentId);
          if (row) row.numRef = freshNumRef(data);
        });
        await sendPayment(item.paymentId, item.phone10, { replaceExpired: true });
        resent += 1;
      } catch (error) {
        console.error(`[reta] reenvío falló ${item.paymentId}`, error);
        try {
          await remote.releaseChargeResend(item.paymentId, claim.previousExpires, payment.peyTransactionId);
        } catch (releaseError) {
          console.error("[reta] no se pudo soltar el reenvío", releaseError);
        }
      }
      continue;
    }
    const claimed = await withData((data) => {
      const row = data.payments.find((entry) => entry.id === item.paymentId);
      if (!row || row.status === "paid" || row.status === "covered") return false;
      if (row.chargeExpiresAt && row.chargeExpiresAt > new Date().toISOString()) return false;
      row.numRef = freshNumRef(data);
      row.status = "pending";
      row.chargeExpiresAt = addSeconds(now, RESEND_LOCK_SECONDS);
      return true;
    });
    if (!claimed) continue;
    try {
      await sendPayment(item.paymentId, item.phone10, { replaceExpired: true });
      resent += 1;
    } catch (error) {
      console.error(`[reta] reenvío falló ${item.paymentId}`, error);
      await withData((data) => {
        const row = data.payments.find((entry) => entry.id === item.paymentId);
        if (!row || row.status === "paid" || row.status === "covered") return;
        if (row.chargeExpiresAt && row.chargeExpiresAt > new Date().toISOString() && row.status !== "sent") {
          row.chargeExpiresAt = item.previousExpires;
        }
      });
    }
  }
  const claimed = await withData((data) =>
    data.reservations
      .filter((reservation) => reservation.status === "claimed" && !reservation.sharesIssuedAt)
      .map((reservation) => reservation.id),
  );
  for (const id of claimed) {
    try {
      await issueShares(id);
    } catch (error) {
      console.error(`[reta] no se pudieron cobrar las partes de ${id}`, error);
    }
  }
  return { expired, resent };
}

export async function prepareReservation(id: string) {
  if (peyMode() === "live") {
    try {
      await reconcileReservation(id);
    } catch (error) {
      console.error("[pey] no se pudo conciliar la reta", error);
    }
  }
  try {
    await expireAndResend();
  } catch (error) {
    console.error("[reta] no se pudo preparar la reta", error);
  }
  try {
    await issueSettlement(id);
  } catch (error) {
    console.error("[reta] no se pudo armar el cierre", error);
  }
  return withData((data) => {
    const reservation = data.reservations.find((item) => item.id === id) ?? null;
    return reservation ? structuredClone(reservation) : null;
  });
}

export async function cancelDraft(reservationId: string, captainId: string) {
  await withData((data) => {
    const reservation = data.reservations.find((item) => item.id === reservationId && item.captainId === captainId);
    if (!reservation || reservation.status !== "draft") throw new AppError("Solo se puede cancelar un borrador.");
    reservation.status = "cancelled";
  });
}

export async function createCourt(owner: User, input: { name: string; venue: string; sport: Sport; hourlyPriceCents: number; clabe: string }) {
  const clabe = normalizeClabe(input.clabe);
  if (!clabe) throw new AppError("Revisa la CLABE: son 18 dígitos y el verificador no coincide.");
  if (!input.name.trim()) throw new AppError("La cancha necesita un nombre.");
  const account = await openBankAccount({
    alias: input.name.trim().slice(0, 40),
    name: owner.name,
    clabe,
    existingId: null,
  });
  const id = crypto.randomUUID();
  await withData((data) => {
    data.courts.push({
      id,
      ownerId: owner.id,
      name: input.name.trim(),
      venue: input.venue.trim(),
      sport: input.sport,
      label: null,
      hourlyPriceCents: input.hourlyPriceCents,
      depositCents: null,
      availability: null,
      opensHour: 7,
      closesHour: 22,
      clabe,
      peyBankAccountId: account.id,
      codiStatus: account.codiStatus,
      active: true,
      createdAt: new Date().toISOString(),
    });
  });
  return id;
}

export function defaultMode(): PayMode {
  return paymentMode();
}

export function isSport(value: string): value is Sport {
  return value === "futbol" || value === "padel" || value === "tenis" || value === "basquet";
}

export function parseRoster(names: string[], phones: string[], emails: string[] = []) {
  if (names.length !== phones.length || names.length < 1) {
    throw new AppError("Escribe el nombre y el celular de cada jugador.");
  }
  const players = names.map((name, index) => {
    const phone10 = toPhone10(phones[index] ?? "");
    const rawEmail = (emails[index] ?? "").trim().toLowerCase();
    const email = rawEmail.includes("@") ? rawEmail : null;
    if (!name.trim()) throw new AppError("A cada jugador le falta el nombre.");
    if (!phone10) throw new AppError(`El celular de ${name.trim()} tiene que ser de 10 dígitos.`);
    return { name: name.trim(), phone10, email };
  });
  const unique = new Set(players.map((player) => player.phone10));
  if (unique.size !== players.length) throw new AppError("Hay dos jugadores con el mismo celular.");
  return players;
}
