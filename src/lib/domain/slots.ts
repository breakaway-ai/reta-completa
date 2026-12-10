import { addSeconds, cdmxInputToIso, formatWhen } from "./concept";
import { slotTaken } from "./slot";
import type { Data, Reservation } from "./model";

export type CourtHours = { id: string; opensHour: number; closesHour: number };

export type TimeSlot = { startsAt: string; label: string };

function calendarKey(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10);
}

/** Calendar day in America/Mexico_City, YYYY-MM-DD. */
export function cdmxDayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** The next calendar days in CDMX, starting today. */
export function nextDayKeys(now = new Date(), count = 7): string[] {
  const today = cdmxDayKey(now.toISOString());
  const [year, month, day] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, offset) => calendarKey(year!, month!, day! + offset));
}

/** Hourly openings for the next 7 days in CDMX, skipping hours already taken. */
export function upcomingSlots(
  court: CourtHours,
  reservations: Pick<Reservation, "id" | "courtId" | "startsAt" | "endsAt" | "status">[],
  now = new Date(),
  dayCount = 7,
): TimeSlot[] {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [year, month, day] = today.split("-").map(Number);
  const data = { reservations } as Data;
  const slots: TimeSlot[] = [];
  for (let offset = 0; offset < dayCount; offset += 1) {
    const key = calendarKey(year!, month!, day! + offset);
    for (let hour = court.opensHour; hour < court.closesHour; hour += 1) {
      const local = `${key}T${String(hour).padStart(2, "0")}:00`;
      const startsAt = cdmxInputToIso(local);
      if (!startsAt || startsAt <= now.toISOString()) continue;
      const endsAt = addSeconds(startsAt, 3600);
      if (slotTaken(data, court.id, startsAt, endsAt)) continue;
      slots.push({ startsAt, label: formatWhen(startsAt) });
    }
  }
  return slots;
}
