import type { CodiStatus, PayMode, Payee } from "./model";

/**
 * Everyone playing pays the same share of the court total, captain included.
 * `otherPlayers` is the rest of the roster. The captain is one more person and is not charged here.
 * Remainder cents go to the earliest teammates, then to the captain, so the parts sum to the total.
 */
export function splitShares(totalCents: number, depositCents: number, otherPlayers: number): number[] {
  assertCourt(totalCents, depositCents);
  if (!Number.isInteger(otherPlayers) || otherPlayers < 0 || otherPlayers > 30) {
    throw new Error("La banda puede tener hasta 30 compañeros.");
  }
  const people = otherPlayers + 1;
  const base = Math.floor(totalCents / people);
  const extra = totalCents % people;
  if (base < 1) {
    throw new Error("La parte de cada quien quedaría en cero. Revisa el costo de la cancha.");
  }
  return Array.from({ length: otherPlayers }, (_, index) => base + (index < extra ? 1 : 0));
}

export type CaptainBill = {
  people: number;
  playerShares: number[];
  captainShareCents: number;
  courtRemainderCents: number;
  captainAddsCents: number;
  captainKeepsCents: number;
};

/** Shares go to the captain only when the mode says so and Banxico already verified the CLABE. */
export function captainCanCollectShares(codiStatus: CodiStatus): boolean {
  return codiStatus === "active";
}

export function sharePayee(paymentMode: PayMode, codiStatus: CodiStatus): Payee {
  if (paymentMode === "direct") return "owner";
  return captainCanCollectShares(codiStatus) ? "captain" : "owner";
}

/** What the captain still owes the court owner after deposit and player shares land. */
export function ownerSettlementCents(
  totalCents: number,
  depositCents: number,
  otherPlayers: number,
  paymentMode: PayMode,
  codiStatus: CodiStatus,
): number {
  const bill = captainBill(totalCents, depositCents, otherPlayers);
  if (sharePayee(paymentMode, codiStatus) === "owner") {
    return Math.max(0, bill.captainShareCents - depositCents);
  }
  return bill.courtRemainderCents;
}

export function captainBill(totalCents: number, depositCents: number, otherPlayers: number): CaptainBill {
  const playerShares = splitShares(totalCents, depositCents, otherPlayers);
  const playerSum = playerShares.reduce((sum, part) => sum + part, 0);
  const courtRemainderCents = totalCents - depositCents;
  return {
    people: otherPlayers + 1,
    playerShares,
    captainShareCents: totalCents - playerSum,
    courtRemainderCents,
    captainAddsCents: Math.max(0, courtRemainderCents - playerSum),
    captainKeepsCents: Math.max(0, playerSum - courtRemainderCents),
  };
}

export function countOtherPlayers<T extends { phone10: string }>(players: T[], captainPhone: string | null): number {
  return players.filter((player) => !captainPhone || player.phone10 !== captainPhone).length;
}

export function rosterOtherCount(
  players: { phone10: string }[],
  captainPhone: string | null,
  shareCount: number,
  coveredShareCount: number,
  rosterSize: number,
): number {
  if (players.length > 0) return countOtherPlayers(players, captainPhone);
  if (shareCount > 0) return shareCount - coveredShareCount;
  return Math.max(0, rosterSize - 1);
}

export function rosterShares<T extends { phone10: string }>(
  totalCents: number,
  depositCents: number,
  players: T[],
  captainPhone: string | null,
): { player: T; amountCents: number; covered: boolean }[] {
  const others = players.filter((player) => !captainPhone || player.phone10 !== captainPhone);
  const bill = captainBill(totalCents, depositCents, others.length);
  let index = 0;
  return players.map((player) => {
    if (captainPhone && player.phone10 === captainPhone) {
      return { player, amountCents: bill.captainShareCents, covered: true };
    }
    const amountCents = bill.playerShares[index] ?? 0;
    index += 1;
    return { player, amountCents, covered: false };
  });
}

function assertCourt(totalCents: number, depositCents: number) {
  if (!Number.isInteger(totalCents) || totalCents <= 0) {
    throw new Error("El costo de la cancha tiene que ser mayor a cero.");
  }
  if (!Number.isInteger(depositCents) || depositCents <= 0) {
    throw new Error("El apartado tiene que ser mayor a cero.");
  }
  if (depositCents >= totalCents) {
    throw new Error("El apartado tiene que ser menor que el costo de la cancha.");
  }
}

/**
 * Payments are ordered by when we recorded them.
 * datePaid only has second precision, so it must not decide order or identity.
 */
export function paymentTimeline<T extends { id: string; createdAt: string; datePaid: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
