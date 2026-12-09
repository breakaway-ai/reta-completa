import { describe, expect, it } from "vitest";
import { cdmxDayKey, nextDayKeys, upcomingSlots } from "./slots";

describe("upcomingSlots", () => {
  it("abre horas del horario y se salta la que ya está tomada", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const slots = upcomingSlots(
      { id: "c1", opensHour: 18, closesHour: 20 },
      [
        {
          id: "r1",
          courtId: "c1",
          startsAt: "2026-12-11T00:00:00.000Z",
          endsAt: "2026-12-11T01:00:00.000Z",
          status: "confirmed",
        },
      ],
      now,
    );
    const labels = slots.map((slot) => slot.startsAt);
    expect(labels).not.toContain("2026-12-11T00:00:00.000Z");
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => slot.startsAt > now.toISOString())).toBe(true);
  });

  it("cuenta el día en CDMX y arma los próximos 7", () => {
    const now = new Date("2026-12-10T04:00:00.000Z");
    expect(cdmxDayKey(now.toISOString())).toBe("2026-12-09");
    expect(nextDayKeys(now)).toEqual([
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
    ]);
  });
});
