import { describe, expect, it } from "vitest";
import { paymentTimeline, splitShares } from "./share";

describe("splitShares", () => {
  it("reparte el resto en partes que suman exacto", () => {
    const parts = splitShares(100_000, 20_000, 3);
    expect(parts).toEqual([26_667, 26_667, 26_666]);
    expect(parts.reduce((sum, part) => sum + part, 0)).toBe(80_000);
  });

  it("parte parejo cuando no hay residuo", () => {
    expect(splitShares(1_000, 100, 3)).toEqual([300, 300, 300]);
  });

  it("rechaza apartado igual o mayor al costo, y equipos vacíos", () => {
    expect(() => splitShares(100, 100, 3)).toThrow(/menor/);
    expect(() => splitShares(100, 0, 3)).toThrow(/apartado/);
    expect(() => splitShares(100, 10, 0)).toThrow(/1 y 30/);
  });
});

describe("paymentTimeline", () => {
  it("no ordena por datePaid aunque coincidan en el mismo segundo", () => {
    const sameSecond = "2026-12-10T03:00:00.000Z";
    const ordered = paymentTimeline([
      { id: "b", createdAt: "2026-12-10T03:00:02.000Z", datePaid: sameSecond },
      { id: "a", createdAt: "2026-12-10T03:00:01.000Z", datePaid: sameSecond },
    ]);
    expect(ordered.map((row) => row.id)).toEqual(["a", "b"]);
  });
});
