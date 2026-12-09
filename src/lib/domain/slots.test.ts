import { describe, expect, it } from "vitest";
import { upcomingSlots } from "./slots";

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
});
