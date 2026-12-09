import type { Data } from "./model";

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function slotTaken(data: Data, courtId: string, startsAt: string, endsAt: string, exceptId?: string): boolean {
  return data.reservations.some(
    (reservation) =>
      reservation.courtId === courtId &&
      reservation.id !== exceptId &&
      (reservation.status === "claimed" || reservation.status === "confirmed") &&
      rangesOverlap(reservation.startsAt, reservation.endsAt, startsAt, endsAt),
  );
}

/** The hour was already taken. The new deposit is refundable and there is no penalty. */
export function releaseIfConflict(data: Data, reservationId: string, now: string): boolean {
  const reservation = data.reservations.find((item) => item.id === reservationId);
  if (!reservation || reservation.status !== "claimed") return false;
  if (!slotTaken(data, reservation.courtId, reservation.startsAt, reservation.endsAt, reservation.id)) return false;
  reservation.status = "failed";
  reservation.failedAt = now;
  for (const payment of data.payments) {
    if (payment.reservationId !== reservation.id) continue;
    if (payment.status === "paid" || payment.status === "sent" || payment.status === "pending") {
      if (payment.kind === "deposit" || payment.status === "paid") payment.status = "refund_due";
    }
  }
  return true;
}
