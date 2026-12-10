import { describe, expect, it } from "vitest";
import { captainBill, ownerSettlementCents, paymentTimeline, sharePayee, splitShares } from "./share";

describe("splitShares", () => {
  it("con $550, apartado de $180 y Santiago, cada quien paga $275", () => {
    const bill = captainBill(55_000, 18_000, 1);
    expect(bill.people).toBe(2);
    expect(bill.playerShares).toEqual([27_500]);
    expect(bill.captainShareCents).toBe(27_500);
    expect(bill.courtRemainderCents).toBe(37_000);
    expect(bill.captainAddsCents).toBe(9_500);
    expect(bill.captainKeepsCents).toBe(0);
    expect(18_000 + bill.captainAddsCents).toBe(bill.captainShareCents);
  });

  it("si el apartado es mayor que la parte, el capitán se queda la diferencia", () => {
    const bill = captainBill(55_000, 30_000, 1);
    expect(bill.playerShares).toEqual([27_500]);
    expect(bill.captainKeepsCents).toBe(2_500);
    expect(bill.captainAddsCents).toBe(0);
    expect(bill.courtRemainderCents).toBe(25_000);
    expect(30_000 - bill.captainKeepsCents).toBe(bill.captainShareCents);
  });

  it("reparte los centavos para que todas las partes sumen el total", () => {
    const parts = splitShares(100, 20, 2);
    const captain = 100 - parts.reduce((sum, part) => sum + part, 0);
    expect(parts).toEqual([34, 33]);
    expect(captain).toBe(33);
    expect(parts.reduce((sum, part) => sum + part, 0) + captain).toBe(100);
  });

  it("parte parejo cuando no hay residuo", () => {
    const bill = captainBill(1_000, 100, 3);
    expect(bill.playerShares).toEqual([250, 250, 250]);
    expect(bill.captainShareCents).toBe(250);
  });

  it("rechaza apartado igual o mayor al costo, y bandas enormes", () => {
    expect(() => splitShares(100, 100, 3)).toThrow(/menor/);
    expect(() => splitShares(100, 0, 3)).toThrow(/apartado/);
    expect(() => splitShares(100, 10, 31)).toThrow(/30/);
  });
});

describe("modo de pago y cierre al dueño", () => {
  it("básquet: directo o capitán sin CLABE activa cobra 200 al capitán", () => {
    expect(ownerSettlementCents(90_000, 25_000, 1, "direct", "pending")).toBe(20_000);
    expect(ownerSettlementCents(90_000, 25_000, 1, "captain", "pending")).toBe(20_000);
    expect(sharePayee("captain", "pending")).toBe("owner");
  });

  it("capitán verificado cobra el resto de la cancha al dueño", () => {
    expect(ownerSettlementCents(90_000, 25_000, 1, "captain", "active")).toBe(65_000);
    expect(sharePayee("captain", "active")).toBe("captain");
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
