/**
 * Splits (total - deposit) across the roster.
 * Remainder centavos go to the earliest players so the parts sum exactly.
 * The deposit is a hold paid to the owner, not one of these parts.
 */
export function splitShares(totalCents: number, depositCents: number, playerCount: number): number[] {
  if (!Number.isInteger(totalCents) || totalCents <= 0) {
    throw new Error("El costo de la cancha tiene que ser mayor a cero.");
  }
  if (!Number.isInteger(depositCents) || depositCents <= 0) {
    throw new Error("El apartado tiene que ser mayor a cero.");
  }
  if (depositCents >= totalCents) {
    throw new Error("El apartado tiene que ser menor que el costo de la cancha.");
  }
  if (!Number.isInteger(playerCount) || playerCount < 1 || playerCount > 30) {
    throw new Error("El equipo necesita entre 1 y 30 jugadores.");
  }
  const remainderPool = totalCents - depositCents;
  const base = Math.floor(remainderPool / playerCount);
  const extra = remainderPool % playerCount;
  if (base < 1) {
    throw new Error("La parte de cada jugador quedaría en cero. Sube el costo o baja el apartado.");
  }
  return Array.from({ length: playerCount }, (_, index) => base + (index < extra ? 1 : 0));
}

/**
 * Payments are ordered by when we recorded them.
 * datePaid only has second precision, so it must not decide order or identity.
 */
export function paymentTimeline<T extends { id: string; createdAt: string; datePaid: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
