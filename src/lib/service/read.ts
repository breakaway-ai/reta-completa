import { readData } from "@/lib/data/store";
import type { User } from "@/lib/domain/model";
import { paidCount } from "@/lib/domain/apply";

export async function snapshot() {
  return readData();
}

export function canSeeReservation(user: User, data: Awaited<ReturnType<typeof readData>>, reservationId: string) {
  const reservation = data.reservations.find((item) => item.id === reservationId);
  if (!reservation) return false;
  if (reservation.captainId === user.id) return true;
  const court = data.courts.find((item) => item.id === reservation.courtId);
  return court?.ownerId === user.id;
}

export function reservationBundle(data: Awaited<ReturnType<typeof readData>>, reservationId: string) {
  const reservation = data.reservations.find((item) => item.id === reservationId) ?? null;
  if (!reservation) return null;
  const court = data.courts.find((item) => item.id === reservation.courtId) ?? null;
  const team = data.teams.find((item) => item.id === reservation.teamId) ?? null;
  const captain = data.users.find((item) => item.id === reservation.captainId) ?? null;
  const owner = data.users.find((item) => item.id === court?.ownerId) ?? null;
  const memberIds = data.members.filter((member) => member.teamId === reservation.teamId).map((member) => member.playerId);
  const players = data.players.filter((player) => memberIds.includes(player.id));
  const payments = data.payments
    .filter((payment) => payment.reservationId === reservation.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return {
    reservation,
    court,
    team,
    captain,
    owner,
    players,
    payments,
    deposit: payments.find((payment) => payment.kind === "deposit") ?? null,
    settlement: payments.find((payment) => payment.kind === "settlement") ?? null,
    payout: data.payouts.find((payout) => payout.reservationId === reservation.id) ?? null,
    penalty: data.penalties.find((penalty) => penalty.reservationId === reservation.id) ?? null,
    notices: data.notices.filter((notice) => notice.reservationId === reservation.id && notice.channel === "in_app"),
    progress: paidCount(data, reservation.id),
  };
}
