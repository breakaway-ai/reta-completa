import { describe, expect, it } from "vitest";
import { clabeLengthError, normalizeClabe } from "./clabe";

describe("CLABE", () => {
  it("no acepta más de 18 dígitos", () => {
    expect(clabeLengthError("0121800011111111191")).toBe("La CLABE no puede tener más de 18 dígitos.");
    expect(clabeLengthError("012180001111111119")).toBeNull();
    expect(normalizeClabe("0121800011111111191")).toBeNull();
  });
});
