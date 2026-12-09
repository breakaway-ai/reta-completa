import { describe, expect, it } from "vitest";
import { authEmailForLogin, isPhoneAuthEmail, signupFailure, visibleAccountEmail } from "./account";

describe("cuenta con celular", () => {
  it("traduce el celular al correo interno y deja un correo real igual", () => {
    expect(authEmailForLogin("55 0000 0002", "5500000002")).toBe("cel.5500000002@phone.reta.completa");
    expect(authEmailForLogin("Beto@Reta.Completa", null)).toBe("beto@reta.completa");
    expect(authEmailForLogin("no-es-cuenta", null)).toBeNull();
  });

  it("esconde el correo interno", () => {
    expect(isPhoneAuthEmail("cel.5500000002@phone.reta.completa")).toBe(true);
    expect(visibleAccountEmail("cel.5500000002@phone.reta.completa")).toBeNull();
    expect(visibleAccountEmail("beto@reta.completa")).toBe("beto@reta.completa");
    expect(visibleAccountEmail(null)).toBeNull();
  });

  it("traduce ok, duplicate e invalid sin mencionar la llave de servicio", () => {
    expect(signupFailure("ok")).toBeNull();
    expect(signupFailure("duplicate")).toBe("Ese correo o celular ya tiene cuenta.");
    expect(signupFailure("invalid")).toMatch(/Revisa/);
    expect(signupFailure("otro")).toMatch(/No se pudo crear/);
    expect(signupFailure("duplicate")).not.toMatch(/llave|servicio/i);
    expect(signupFailure(null)).not.toMatch(/llave|servicio/i);
  });
});
