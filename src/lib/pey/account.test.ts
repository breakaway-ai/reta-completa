import { afterEach, describe, expect, it } from "vitest";
import { clabeView, needsClabeRegistration, readBankAccountUpdate } from "@/lib/pey/account";
import { setPeyFetcher } from "@/lib/pey/client";
import { AppError, registerPersonClabe } from "@/lib/service/flow";

const saved = {
  PEY_MODE: process.env.PEY_MODE,
  PEY_API_KEY: process.env.PEY_API_KEY,
  PEY_DEMO_BANK_ACCOUNT_ID: process.env.PEY_DEMO_BANK_ACCOUNT_ID,
};

afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  setPeyFetcher(null);
});

describe("registro de CLABE", () => {
  it("no vuelve a registrar una CLABE que ya está dada de alta", () => {
    expect(needsClabeRegistration({ previousClabe: "012180001111111119", nextClabe: "012180001111111119", peyBankAccountId: "ba_1" })).toBe(false);
    expect(needsClabeRegistration({ previousClabe: "012180001111111119", nextClabe: "014180007272727279", peyBankAccountId: "ba_1" })).toBe(true);
    expect(needsClabeRegistration({ previousClabe: "012180001111111119", nextClabe: "012180001111111119", peyBankAccountId: null })).toBe(true);
  });

  it("en mock una CLABE guardada se ve activa", () => {
    expect(clabeView({ clabe: null, codiStatus: "pending", mock: true })).toBe("none");
    expect(clabeView({ clabe: "012180001111111119", codiStatus: "pending", mock: true })).toBe("active");
    expect(clabeView({ clabe: "012180001111111119", codiStatus: "pending", mock: false })).toBe("pending");
    expect(clabeView({ clabe: "012180001111111119", codiStatus: "error", mock: false })).toBe("error");
  });

  it("en vivo manda la CLABE a pey y no la marca activa si el banco la rechaza", async () => {
    process.env.PEY_MODE = "live";
    process.env.PEY_API_KEY = "test-key";
    process.env.PEY_DEMO_BANK_ACCOUNT_ID = "01M9EEFGX634W5PAYMM2PBP6Y0";
    const bodies: unknown[] = [];
    setPeyFetcher(async () => {
      return new Response(JSON.stringify({ error: { type: "VALIDATION", message: "CLABE inválida" } }), { status: 400 });
    });
    await expect(registerPersonClabe({ userId: "u1", name: "Beto", clabe: "012180001111111119" })).rejects.toBeInstanceOf(AppError);
    setPeyFetcher(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({ id: "ba_nueva", codiStatus: "PENDING" });
    });
    const account = await registerPersonClabe({ userId: "u1", name: "Beto", clabe: "012180001111111119" });
    expect(account).toEqual({ id: "ba_nueva", codiStatus: "pending" });
    expect(bodies).toEqual([
      expect.objectContaining({ clabe: "012180001111111119", entity: "PERSON", name: "Beto" }),
    ]);
  });

  it("el webhook de cuenta solo cuenta cuando ya quedó ACTIVE", () => {
    expect(readBankAccountUpdate({ type: "bank.account.updated", codiStatus: "ACTIVE", bankAccountId: "01JBAVWE4NS5TGXHWGMX3KH23Q" })).toEqual({
      bankAccountId: "01JBAVWE4NS5TGXHWGMX3KH23Q",
    });
    expect(readBankAccountUpdate({ type: "bank.account.updated", codiStatus: "PENDING", bankAccountId: "01JBAVWE4NS5TGXHWGMX3KH23Q" })).toBeNull();
    expect(readBankAccountUpdate({ type: "codi.pn.payment_received", transactionId: "tx" })).toBeNull();
  });
});
