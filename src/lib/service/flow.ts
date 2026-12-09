import { chargeAmountCents, claimWindowSeconds, dataMode, hasServiceRole, paymentMode, peyMode } from "@/lib/env";
import { applyToState, ensureAnnouncements, expireDue } from "@/lib/domain/apply";
import { addSeconds, buildConcept, buildNumRef } from "@/lib/domain/concept";
import { normalizeClabe } from "@/lib/domain/clabe";
import type { Data, PayMode, Payment, Sport, User } from "@/lib/domain/model";
import { releaseIfConflict, slotTaken } from "@/lib/domain/slot";
import { splitShares } from "@/lib/domain/share";
import { toPhone10 } from "@/lib/domain/phone";
import { CHARGE_TTL_SECONDS, createPush, createQr, getTransaction, PeyError, registerBankAccount } from "@/lib/pey/client";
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

async function attachCharge(payment: Payment, phone10: string | null, qrNumRef: string) {
  const metadata = {
    paymentId: payment.id,
    reservationId: payment.reservationId,
    ...(payment.playerId ? { playerId: payment.playerId } : {}),
  };
  const base = {
    amountCents: payment.chargeCents,
    concept: payment.concept,
    numRef: payment.numRef,
    metadata,
    ...(payment.bankAccountId ? { bankAccountId: payment.bankAccountId } : {}),
  };
  const now = new Date().toISOString();
  if (phone10) {
    const push = await createPush({ ...base, phone10 });
    payment.peyTransactionId = push.transactionId;
    payment.peyCodiId = push.codiId;
  }
  try {
    const qr = await createQr({ ...base, numRef: qrNumRef });
    payment.peyQrId = qr.qrId;
    payment.qrString = qr.qrString;
    const png = (await renderQr(qr.qrString)) ?? (qr.qrImageBase64 ? Buffer.from(qr.qrImageBase64, "base64") : null);
    payment.qrImage = png ? png.toString("base64") : qr.qrImageBase64;
  } catch (error) {
    if (!payment.peyTransactionId) throw error;
  }
  if (!payment.peyTransactionId && !payment.peyQrId) {
    throw new PeyError(502, "NO_CHARGE", "No salió ni la notificación ni el código.");
  }
  payment.status = "sent";
  payment.chargeExpiresAt = addSeconds(now, CHARGE_TTL_SECONDS);
}

export async function openBankAccount(input: { alias: string; name: string; clabe: string; existingId: string | null }) {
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
  const shares = splitShares(input.totalCents, input.depositCents, input.players.length);
  if (shares.length !== input.players.length) throw new AppError("No se pudo calcular la parte de cada quien.");
  const clabe = input.paymentMode === "captain" ? normalizeClabe(input.captainClabe ?? "") : normalizeClabe(input.captainClabe ?? "") ?? input.captain.clabe;
  if (input.paymentMode === "captain" && !clabe) {
    throw new AppError("En este modo necesitamos tu CLABE: ahí llegan las partes del equipo.");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  let depositId = "";
  await withData((data) => {
    const court = data.courts.find((item) => item.id === input.courtId && item.active);
    if (!court) throw new AppError("Esa cancha no está disponible.");
    const endsAt = addSeconds(input.startsAt, 3600);
    if (slotTaken(data, court.id, input.startsAt, endsAt)) {
      throw new AppError("Esa hora ya está apartada o confirmada.");
    }
    if (peyMode() === "live" && court.codiStatus !== "active") {
      throw new AppError("La cancha todavía no tiene lista la cuenta que recibe el apartado.");
    }
    const captain = data.users.find((user) => user.id === input.captain.id);
    if (!captain) throw new AppError("No encontramos tu cuenta.");
    if (input.captain.phone10) captain.phone10 = input.captain.phone10;
    if (clabe) {
      captain.clabe = clabe;
      if (peyMode() === "mock") {
        captain.peyBankAccountId = captain.peyBankAccountId ?? `mock_ba_${captain.id}`;
        captain.codiStatus = "active";
      }
    }
    if (input.paymentMode === "captain" && peyMode() === "live" && captain.codiStatus !== "active") {
      throw new AppError("Tu cuenta todavía no puede recibir las partes. Puede tardar unos días en activarse.");
    }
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
      bankAccountId: court.peyBankAccountId,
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

async function sendPayment(paymentId: string, phone10: string | null) {
  const snapshot = await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment || payment.status === "paid" || payment.status === "covered" || payment.status === "refund_due") return null;
    return structuredClone(payment);
  });
  if (!snapshot) return;
  const draft = structuredClone(snapshot);
  const qrNumRef = buildNumRef();
  draft.numRef = snapshot.numRef || buildNumRef();
  try {
    await attachCharge(draft, phone10, qrNumRef);
  } catch (error) {
    const message = error instanceof PeyError ? error.message : "No se pudo crear el cobro.";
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
      qrId: draft.peyQrId,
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
}

export async function resendCharge(paymentId: string) {
  const phone = await withData((data) => {
    const payment = data.payments.find((item) => item.id === paymentId);
    if (!payment) return null;
    if (payment.kind === "deposit") {
      const reservation = data.reservations.find((item) => item.id === payment.reservationId);
      return data.users.find((user) => user.id === reservation?.captainId)?.phone10 ?? null;
    }
    return data.players.find((player) => player.id === payment.playerId)?.phone10 ?? null;
  });
  await sendPayment(paymentId, phone);
}

export async function issueShares(reservationId: string): Promise<void> {
  const todo: { paymentId: string; phone10: string }[] = [];
  await withData((data) => {
    const reservation = data.reservations.find((item) => item.id === reservationId);
    if (!reservation || reservation.status !== "claimed") return;
    if (releaseIfConflict(data, reservationId, new Date().toISOString())) return;
    const existing = data.payments.filter((payment) => payment.reservationId === reservationId && payment.kind === "share");
    if (reservation.sharesIssuedAt && existing.length > 0) {
      for (const payment of existing) {
        if (payment.status === "pending") {
          const player = data.players.find((item) => item.id === payment.playerId);
          if (player) todo.push({ paymentId: payment.id, phone10: player.phone10 });
        }
      }
      return;
    }
    const captain = data.users.find((user) => user.id === reservation.captainId);
    const court = data.courts.find((item) => item.id === reservation.courtId);
    const team = data.teams.find((item) => item.id === reservation.teamId);
    const members = data.members.filter((member) => member.teamId === reservation.teamId);
    const players = members
      .map((member) => data.players.find((player) => player.id === member.playerId))
      .filter((player): player is NonNullable<typeof player> => !!player);
    const amounts = splitShares(reservation.totalCents, reservation.depositCents, players.length);
    const concept = buildConcept(reservation.startsAt, team?.name ?? "Reta");
    players.forEach((player, index) => {
      const covered = reservation.paymentMode === "captain" && captain?.phone10 === player.phone10;
      const paymentId = crypto.randomUUID();
      const payee = reservation.paymentMode === "direct" ? "owner" : "captain";
      data.payments.push({
        id: paymentId,
        reservationId,
        playerId: player.id,
        kind: "share",
        amountCents: amounts[index] ?? 0,
        chargeCents: chargeAmountCents(amounts[index] ?? 0),
        status: covered ? "covered" : "pending",
        payee,
        numRef: freshNumRef(data),
        concept,
        peyTransactionId: null,
        peyCodiId: null,
        peyQrId: null,
        qrString: null,
        qrImage: null,
        bankAccountId: payee === "owner" ? court?.peyBankAccountId ?? null : captain?.peyBankAccountId ?? null,
        payerClabe: null,
        trackingKey: null,
        datePaid: null,
        chargeExpiresAt: null,
        attempt: 0,
        createdAt: new Date().toISOString(),
      });
      if (!covered) todo.push({ paymentId, phone10: player.phone10 });
    });
    reservation.sharesIssuedAt = new Date().toISOString();
  });
  for (const item of todo) {
    try {
      await sendPayment(item.paymentId, item.phone10);
    } catch (error) {
      console.error(`[reta] no se pudo cobrar ${item.paymentId}`, error);
    }
  }
}

export async function applyRawWebhook(raw: string, headers: Headers): Promise<{ status: number; body: { result?: string; error?: string } }> {
  let event: ReturnType<typeof verifyPeyWebhook>;
  try {
    event = verifyPeyWebhook(raw, headers);
  } catch {
    return { status: 401, body: { error: "invalid signature" } };
  }
  try {
    const now = new Date().toISOString();
    if (dataMode() === "supabase") {
      const { applyRemote } = await import("@/lib/data/remote");
      const applied = await applyRemote(event, now);
      if (applied.reservationId) {
        await withData((data) => ensureAnnouncements(data, applied.reservationId as string, now));
      }
      if (applied.result === "deposit_claimed" && applied.reservationId) await issueShares(applied.reservationId);
      return { status: 200, body: { result: applied.result } };
    }
    const result = await withData((data) => {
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
      return next.result;
    });
    if (result === "deposit_claimed" && event.paymentId) {
      // paymentId may be absent; look up by transaction after the state was saved
    }
    if (result === "deposit_claimed") {
      const reservationId = await withData((data) => {
        const payment =
          data.payments.find((item) => item.peyTransactionId === event.transactionId) ??
          data.payments.find((item) => item.id === event.paymentId);
        return payment?.reservationId ?? null;
      });
      if (reservationId) await issueShares(reservationId);
    }
    return { status: 200, body: { result } };
  } catch (error) {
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
  const due: { paymentId: string; phone10: string }[] = [];
  await withData(async (data) => {
    for (const reservation of data.reservations) {
      if (reservation.status !== "claimed") continue;
      if (reservation.sharesIssuedAt === null && data.payments.some((payment) => payment.reservationId === reservation.id && payment.kind === "deposit" && payment.status === "paid")) {
        // filled below
      }
    }
    for (const payment of data.payments) {
      if (payment.kind !== "share" || payment.status !== "sent" || !payment.chargeExpiresAt) continue;
      if (payment.chargeExpiresAt > now || payment.attempt >= MAX_ATTEMPTS) continue;
      const reservation = data.reservations.find((item) => item.id === payment.reservationId);
      if (!reservation || reservation.status !== "claimed") continue;
      if (payment.peyTransactionId && peyMode() === "live" && !payment.peyTransactionId.startsWith("mock_")) {
        try {
          const tx = await getTransaction(payment.peyTransactionId);
          if (tx.status === "PAID") continue;
        } catch (error) {
          console.error(`[pey] no se pudo consultar ${payment.id}`, error);
          continue;
        }
      }
      const player = data.players.find((item) => item.id === payment.playerId);
      if (!player) continue;
      payment.numRef = freshNumRef(data);
      payment.status = "pending";
      due.push({ paymentId: payment.id, phone10: player.phone10 });
    }
  });
  for (const item of due) {
    try {
      await sendPayment(item.paymentId, item.phone10);
    } catch (error) {
      console.error(`[reta] reenvío falló ${item.paymentId}`, error);
    }
  }
  const claimed = await withData((data) =>
    data.reservations
      .filter((reservation) => reservation.status === "claimed" && !reservation.sharesIssuedAt)
      .map((reservation) => reservation.id),
  );
  for (const id of claimed) await issueShares(id);
  return { expired, resent: due.length };
}

export async function prepareReservation(id: string) {
  await expireAndResend();
  return withData((data) => {
    const reservation = data.reservations.find((item) => item.id === id) ?? null;
    return reservation ? structuredClone(reservation) : null;
  });
}

export async function markPayoutPaid(reservationId: string, userId: string) {
  await withData((data) => {
    const reservation = data.reservations.find((item) => item.id === reservationId);
    const court = reservation ? data.courts.find((item) => item.id === reservation.courtId) : null;
    if (!reservation || (reservation.captainId !== userId && court?.ownerId !== userId)) {
      throw new AppError("No puedes actualizar ese pago.");
    }
    const payout = data.payouts.find((item) => item.reservationId === reservationId);
    if (!payout || payout.status === "not_required") return;
    payout.status = "paid";
    payout.paidAt = new Date().toISOString();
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
