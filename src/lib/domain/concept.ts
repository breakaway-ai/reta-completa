const MAX_CONCEPT = 40;

function ascii(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "Reta jueves 9 pm - Halcones", at most 40 ASCII characters. */
export function buildConcept(startsAtIso: string, teamName: string): string {
  const when = new Date(startsAtIso);
  const weekday = new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    weekday: "long",
  }).format(when);
  const hour = new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    hour: "numeric",
    hour12: true,
  })
    .format(when)
    .replace(/\./g, "")
    .replace(/\s+/g, " ");
  const text = ascii(`Reta ${weekday} ${hour} - ${teamName}`);
  return text.slice(0, MAX_CONCEPT).trim() || "Reta";
}

/** 1 to 7 digits, never "0". */
export function buildNumRef(): string {
  return String(Math.floor(1 + Math.random() * 9_999_999));
}

export function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** datetime-local value interpreted as America/Mexico_City (UTC−6, no DST). */
export function cdmxInputToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const date = new Date(`${local}:00-06:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function addSeconds(iso: string, seconds: number): string {
  return new Date(new Date(iso).getTime() + seconds * 1000).toISOString();
}
