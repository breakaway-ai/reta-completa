const mxn = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 125050 -> "$1,250.50" */
export function formatMXN(cents: number): string {
  return `$${mxn.format(cents / 100)}`;
}

export function centsToPesos(cents: number): number {
  return Math.round(cents) / 100;
}

export function pesosToCents(pesos: number): number {
  return Math.round(pesos * 100);
}

/** Form field "200" or "200.50" to centavos. */
export function pesosInputToCents(input: string): number | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  if (!Number.isInteger(cents) || cents < 0) return null;
  return cents;
}
