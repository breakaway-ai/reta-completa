import { formatMXN } from "./money";
import type { Data, FlowResult, IncomingPayment, Notice, Payment, Reservation } from "./model";
import { ownerSettlementCents, rosterOtherCount } from "./share";

const PAYMENT_TYPES = new Set(["codi.pn.payment_received", "codi.qr.payment_received"]);
const SETTLED = new Set(["paid", "covered", "refund_due"]);

function byRecorded<T extends { id: string; createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

function findPayment(data: Data, incoming: IncomingPayment): Payment | null {
  const ids = new Set<string>();
  if (incoming.transactionId) {
    for (const attempt of data.attempts) {
      if (attempt.transactionId === incoming.transactionId) ids.add(attempt.paymentId);
    }
    for (const payment of data.payments) {
      if (payment.peyTransactionId === incoming.transactionId) ids.add(payment.id);
    }
  }
  if (incoming.codiQrId) {
    for (const attempt of data.attempts) {
      if (attempt.qrId === incoming.codiQrId) ids.add(attempt.paymentId);
    }
    for (const payment of data.payments) {
      if (payment.peyQrId === incoming.codiQrId) ids.add(payment.id);
    }
  }
  if (incoming.paymentId) ids.add(incoming.paymentId);
  const found = data.payments.filter((payment) => ids.has(payment.id));
  return byRecorded(found)[0] ?? null;
}

function note(data: Data, webhookId: string, value: string) {
  const event = data.events.find((item) => item.webhookId === webhookId);
  if (event) event.note = value;
}

function notify(data: Data, notice: Omit<Notice, "id" | "channel"> & { channel?: Notice["channel"] }) {
  const channel = notice.channel ?? "in_app";
  const exists = data.notices.some(
    (item) =>
      item.reservationId === notice.reservationId &&
      item.kind === notice.kind &&
      item.channel === channel &&
      item.phone10 === notice.phone10,
  );
  if (exists) return;
  data.notices.push({ ...notice, channel, id: `nt_${data.notices.length + 1}_${notice.kind}` });
  if (channel === "in_app" && notice.phone10) {
    notify(data, { ...notice, channel: "whatsapp" });
  }
}

function teamName(data: Data, reservation: Reservation): string {
  return data.teams.find((team) => team.id === reservation.teamId)?.name ?? "tu equipo";
}

function courtOf(data: Data, reservation: Reservation) {
  return data.courts.find((court) => court.id === reservation.courtId) ?? null;
}

function captainOf(data: Data, reservation: Reservation) {
  return data.users.find((user) => user.id === reservation.captainId) ?? null;
}

function ownerOf(data: Data, reservation: Reservation) {
  const court = courtOf(data, reservation);
  if (!court) return null;
  return data.users.find((user) => user.id === court.ownerId) ?? null;
}

function playerPhone(data: Data, playerId: string | null): string | null {
  if (!playerId) return null;
  return data.players.find((player) => player.id === playerId)?.phone10 ?? null;
}

/** Captain still owes the owner after all shares are in. */
export function settlementPending(data: Data, reservationId: string): boolean {
  const payout = data.payouts.find((item) => item.reservationId === reservationId);
  if (!payout || payout.status === "not_required" || payout.status === "paid") return false;
  const settlement = data.payments.find((payment) => payment.reservationId === reservationId && payment.kind === "settlement");
  if (settlement && (settlement.status === "paid" || settlement.status === "covered")) return false;
  return payout.amountCents > 0;
}

export function reservationFullyPaid(data: Data, reservationId: string): boolean {
  const reservation = data.reservations.find((item) => item.id === reservationId);
  if (!reservation || reservation.status !== "confirmed") return false;
  return !settlementPending(data, reservationId);
}

/** Same claim_expires_at from deposit through captain settlement. */
export function expiresForClaimWindow(data: Data, reservation: Reservation, now: string): boolean {
  if (!reservation.claimExpiresAt || reservation.claimExpiresAt > now) return false;
  if (reservation.status === "claimed") return true;
  if (reservation.status === "confirmed" && settlementPending(data, reservation.id)) return true;
  return false;
}

export function claimClockApplies(data: Data, reservation: Reservation): boolean {
  if (!reservation.claimExpiresAt) return false;
  if (reservation.status === "claimed") return true;
  if (reservation.status === "confirmed" && settlementPending(data, reservation.id)) return true;
  return false;
}

/** Deposit stays with the owner. Paid shares are flagged for a manual refund. */
export function failReservation(data: Data, reservation: Reservation, now: string) {
  if (!expiresForClaimWindow(data, reservation, now)) return false;
  if (reservation.status !== "claimed" && reservation.status !== "confirmed") return false;
  reservation.status = "failed";
  reservation.failedAt = now;
  if (!data.penalties.some((penalty) => penalty.reservationId === reservation.id)) {
    data.penalties.push({
      id: `pen_${reservation.id}`,
      reservationId: reservation.id,
      amountCents: reservation.depositCents,
      createdAt: now,
    });
  }
  for (const payment of data.payments) {
    if (payment.reservationId === reservation.id && payment.kind === "share" && payment.status === "paid") {
      payment.status = "refund_due";
    }
  }
  const name = teamName(data, reservation);
  const captain = captainOf(data, reservation);
  notify(data, {
    reservationId: reservation.id,
    kind: "failed_captain",
    audience: "captain",
    phone10: captain?.phone10 ?? null,
    body: `La reta de ${name} no se liquidó a tiempo. El apartado de ${formatMXN(reservation.depositCents)} se queda como pena de la cancha. Las partes ya pagadas quedan para reembolso manual.`,
    createdAt: now,
  });
  const owner = ownerOf(data, reservation);
  notify(data, {
    reservationId: reservation.id,
    kind: "failed_owner",
    audience: "owner",
    phone10: owner?.phone10 ?? null,
    body: `La reta de ${name} no se armó. Te quedas el apartado de ${formatMXN(reservation.depositCents)}. La hora quedó libre.`,
    createdAt: now,
  });
  for (const payment of data.payments) {
    if (payment.reservationId !== reservation.id || payment.kind !== "share" || payment.status !== "refund_due") continue;
    notify(data, {
      reservationId: reservation.id,
      kind: `refund_${payment.id}`,
      audience: "player",
      phone10: playerPhone(data, payment.playerId),
      body: `La reta de ${name} no se armó. Tu pago de ${formatMXN(payment.amountCents)} queda pendiente de reembolso manual.`,
      createdAt: now,
    });
  }
  return true;
}

export function expireDue(input: Data, now: string): { data: Data; expiredIds: string[] } {
  const data = structuredClone(input);
  const expiredIds: string[] = [];
  for (const reservation of data.reservations) {
    if (failReservation(data, reservation, now)) expiredIds.push(reservation.id);
  }
  return { data, expiredIds };
}

function reservationPlayers(data: Data, reservation: Reservation) {
  const members = data.members.filter((member) => member.teamId === reservation.teamId);
  return members
    .map((member) => data.players.find((player) => player.id === member.playerId))
    .filter((player): player is NonNullable<typeof player> => !!player);
}

function otherPlayerCount(data: Data, reservation: Reservation): number {
  const captain = captainOf(data, reservation);
  const players = reservationPlayers(data, reservation);
  const shares = data.payments.filter((payment) => payment.reservationId === reservation.id && payment.kind === "share");
  return rosterOtherCount(
    players,
    captain?.phone10 ?? null,
    shares.length,
    shares.filter((payment) => payment.status === "covered").length,
    reservation.playerCount,
  );
}

function settlementCentsFor(data: Data, reservation: Reservation): number {
  const captain = captainOf(data, reservation);
  const others = otherPlayerCount(data, reservation);
  return ownerSettlementCents(
    reservation.totalCents,
    reservation.depositCents,
    others,
    reservation.paymentMode,
    captain?.codiStatus ?? "pending",
  );
}

function confirmReservation(data: Data, reservation: Reservation, now: string): boolean {
  if (reservation.status !== "claimed") return false;
  if (!reservation.claimExpiresAt || reservation.claimExpiresAt <= now) return false;
  const shares = data.payments.filter((payment) => payment.reservationId === reservation.id && payment.kind === "share");
  if (shares.length === 0) return false;
  if (!shares.every((payment) => payment.status === "paid" || payment.status === "covered")) return false;
  reservation.status = "confirmed";
  reservation.confirmedAt = now;
  const court = courtOf(data, reservation);
  const name = teamName(data, reservation);
  const captain = captainOf(data, reservation);
  const owner = ownerOf(data, reservation);
  const settlement = settlementCentsFor(data, reservation);
  const payout = data.payouts.find((item) => item.reservationId === reservation.id);
  if (payout) {
    payout.amountCents = settlement;
    if (settlement <= 0 && payout.status === "pending") {
      payout.status = "not_required";
    }
  } else {
    data.payouts.push({
      id: `pay_${reservation.id}`,
      reservationId: reservation.id,
      amountCents: settlement,
      reference: name,
      payeeClabe: court?.clabe ?? "",
      status: settlement <= 0 ? "not_required" : "pending",
      createdAt: now,
      paidAt: null,
    });
  }
  const rest = formatMXN(settlement);
  const ownerName = owner?.name ?? "el dueño";
  if (settlement > 0) {
    notify(data, {
      reservationId: reservation.id,
      kind: "confirmed_captain",
      audience: "captain",
      phone10: captain?.phone10 ?? null,
      body: `Reta completa. Te mandamos un CoDi por ${rest} para ${ownerName}. Así cierras lo que falta de la cancha.`,
      createdAt: now,
    });
    notify(data, {
      reservationId: reservation.id,
      kind: "confirmed_owner",
      audience: "owner",
      phone10: owner?.phone10 ?? null,
      body: `${name} quedó confirmada. El capitán paga ${rest} por CoDi para cerrar la renta.`,
      createdAt: now,
    });
  } else {
    notify(data, {
      reservationId: reservation.id,
      kind: "confirmed_captain",
      audience: "captain",
      phone10: captain?.phone10 ?? null,
      body: `Reta completa. El dueño ya recibió el apartado y las partes. Nos vemos en ${name}.`,
      createdAt: now,
    });
    notify(data, {
      reservationId: reservation.id,
      kind: "confirmed_owner",
      audience: "owner",
      phone10: owner?.phone10 ?? null,
      body: `${name} quedó confirmada. Apartado y partes ya cayeron en tu cuenta.`,
      createdAt: now,
    });
  }
  for (const payment of shares) {
    notify(data, {
      reservationId: reservation.id,
      kind: `confirmed_${payment.id}`,
      audience: "player",
      phone10: playerPhone(data, payment.playerId),
      body: `La reta de ${name} quedó confirmada.`,
      createdAt: now,
    });
  }
  return true;
}

/**
 * Applies one signed payment notice. Idempotent by webhook id and by transaction id.
 * A second payment with the same timestamp still counts: identity is the transaction, not datePaid.
 */
export function applyToState(
  input: Data,
  incoming: IncomingPayment,
  now: string,
  claimSeconds: number,
): { data: Data; result: FlowResult } {
  const data = structuredClone(input);
  if (data.events.some((event) => event.webhookId === incoming.webhookId)) {
    return { data: input, result: "duplicate" };
  }
  data.events.push({
    webhookId: incoming.webhookId,
    transactionId: incoming.transactionId ?? null,
    type: incoming.type,
    note: null,
    createdAt: now,
  });
  if (!PAYMENT_TYPES.has(incoming.type)) {
    note(data, incoming.webhookId, "ignored");
    return { data, result: "ignored" };
  }
  if (incoming.transactionId && data.applied.some((row) => row.transactionId === incoming.transactionId)) {
    note(data, incoming.webhookId, "duplicate");
    return { data, result: "duplicate" };
  }
  const payment = findPayment(data, incoming);
  if (!payment) {
    note(data, incoming.webhookId, "unknown_charge");
    return { data, result: "unknown_charge" };
  }
  if (incoming.transactionId) {
    data.applied.push({ transactionId: incoming.transactionId, paymentId: payment.id });
  }
  if (incoming.amountCents === undefined || incoming.amountCents < payment.chargeCents) {
    note(data, incoming.webhookId, "amount_mismatch");
    return { data, result: "amount_mismatch" };
  }
  const reservation = data.reservations.find((item) => item.id === payment.reservationId);
  if (!reservation) {
    note(data, incoming.webhookId, "unknown_charge");
    return { data, result: "unknown_charge" };
  }

  const stamp = () => {
    if (incoming.payerClabe) payment.payerClabe = incoming.payerClabe;
    if (incoming.trackingKey) payment.trackingKey = incoming.trackingKey;
    payment.datePaid = incoming.datePaid ?? now;
  };

  if (SETTLED.has(payment.status)) {
    note(data, incoming.webhookId, "extra_payment");
    return { data, result: "extra_payment" };
  }

  if (expiresForClaimWindow(data, reservation, now)) {
    failReservation(data, reservation, now);
  }

  if (reservation.status === "failed" || reservation.status === "cancelled") {
    stamp();
    payment.status = payment.kind === "share" ? "refund_due" : "paid";
    if (payment.kind === "share") {
      const name = teamName(data, reservation);
      notify(data, {
        reservationId: reservation.id,
        kind: `refund_${payment.id}`,
        audience: "player",
        phone10: playerPhone(data, payment.playerId),
        body: `La reta de ${name} no se armó. Tu pago de ${formatMXN(payment.amountCents)} queda pendiente de reembolso manual.`,
        createdAt: now,
      });
    }
    note(data, incoming.webhookId, "late_refund");
    return { data, result: "late_refund" };
  }

  stamp();
  payment.status = "paid";

  if (payment.kind === "deposit" && reservation.status === "draft") {
    reservation.status = "claimed";
    reservation.claimedAt = now;
    reservation.claimExpiresAt = new Date(new Date(now).getTime() + claimSeconds * 1000).toISOString();
    const captain = captainOf(data, reservation);
    notify(data, {
      reservationId: reservation.id,
      kind: "claimed",
      audience: "captain",
      phone10: captain?.phone10 ?? null,
      body: `La cancha quedó apartada por ${Math.round(claimSeconds / 60)} minutos. En cuanto pague el equipo, la reta se confirma.`,
      createdAt: now,
    });
    note(data, incoming.webhookId, "deposit_claimed");
    return { data, result: "deposit_claimed" };
  }

  if (payment.kind === "share" && confirmReservation(data, reservation, now)) {
    note(data, incoming.webhookId, "confirmed");
    return { data, result: "confirmed" };
  }

  if (payment.kind === "settlement" && reservation.status === "confirmed") {
    const payout = data.payouts.find((item) => item.reservationId === reservation.id);
    if (payout && payout.status === "pending") {
      payout.status = "paid";
      payout.paidAt = now;
    }
    note(data, incoming.webhookId, "settlement_paid");
    return { data, result: "settlement_paid" };
  }

  note(data, incoming.webhookId, "paid");
  return { data, result: "paid" };
}

/** Fills in-app and WhatsApp-stub notices when the row was updated in SQL. */
export function ensureAnnouncements(data: Data, reservationId: string, now: string) {
  const reservation = data.reservations.find((item) => item.id === reservationId);
  if (!reservation) return;
  const name = teamName(data, reservation);
  const captain = captainOf(data, reservation);
  const owner = ownerOf(data, reservation);
  const court = courtOf(data, reservation);
  if (reservation.status === "claimed") {
    notify(data, {
      reservationId,
      kind: "claimed",
      audience: "captain",
      phone10: captain?.phone10 ?? null,
      body: "La cancha quedó apartada. En cuanto pague el equipo, la reta se confirma.",
      createdAt: now,
    });
  }
  if (reservation.status === "confirmed") {
    const settlement = settlementCentsFor(data, reservation);
    const rest = formatMXN(settlement);
    const ownerName = owner?.name ?? "el dueño";
    if (settlement > 0) {
      notify(data, {
        reservationId,
        kind: "confirmed_captain",
        audience: "captain",
        phone10: captain?.phone10 ?? null,
        body: `Reta completa. Te mandamos un CoDi por ${rest} para ${ownerName}. Así cierras lo que falta de la cancha.`,
        createdAt: now,
      });
      notify(data, {
        reservationId,
        kind: "confirmed_owner",
        audience: "owner",
        phone10: owner?.phone10 ?? null,
        body: `${name} quedó confirmada. El capitán paga ${rest} por CoDi para cerrar la renta.`,
        createdAt: now,
      });
    } else {
      notify(data, {
        reservationId,
        kind: "confirmed_captain",
        audience: "captain",
        phone10: captain?.phone10 ?? null,
        body: `Reta completa. El dueño ya recibió el apartado y las partes.`,
        createdAt: now,
      });
      notify(data, {
        reservationId,
        kind: "confirmed_owner",
        audience: "owner",
        phone10: owner?.phone10 ?? null,
        body: `${name} quedó confirmada. Apartado y partes ya cayeron en tu cuenta.`,
        createdAt: now,
      });
    }
  }
  if (reservation.status === "failed") {
    notify(data, {
      reservationId,
      kind: "failed_captain",
      audience: "captain",
      phone10: captain?.phone10 ?? null,
      body: `La reta de ${name} no se completó a tiempo. El apartado de ${formatMXN(reservation.depositCents)} se queda como pena de la cancha.`,
      createdAt: now,
    });
    for (const payment of data.payments) {
      if (payment.reservationId !== reservationId || payment.status !== "refund_due") continue;
      notify(data, {
        reservationId,
        kind: `refund_${payment.id}`,
        audience: "player",
        phone10: playerPhone(data, payment.playerId),
        body: `La reta de ${name} no se armó. Tu pago de ${formatMXN(payment.amountCents)} queda pendiente de reembolso manual.`,
        createdAt: now,
      });
    }
  }
}

export function sharesSettled(data: Data, reservationId: string): boolean {
  const shares = data.payments.filter((payment) => payment.reservationId === reservationId && payment.kind === "share");
  return shares.length > 0 && shares.every((payment) => payment.status === "paid" || payment.status === "covered");
}

export function paidCount(data: Data, reservationId: string): { paid: number; total: number } {
  const shares = data.payments.filter((payment) => payment.reservationId === reservationId && payment.kind === "share");
  const paid = shares.filter((payment) => payment.status === "paid" || payment.status === "covered").length;
  return { paid, total: shares.length };
}
