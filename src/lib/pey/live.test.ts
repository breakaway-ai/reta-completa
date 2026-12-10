import { afterEach, describe, expect, it } from "vitest";
import { accountCanReceive, outboundBankAccountId } from "@/lib/env";
import { emptyData, type Data, type Payment } from "@/lib/domain/model";
import { createPush, createQr, PeyError, setPeyFetcher } from "@/lib/pey/client";
import { paymentHint, pushFailureMessage, replacementAllowed } from "@/lib/service/flow";
import { reconcileData } from "@/lib/pey/reconcile";
import { chargeAmountCents } from "@/lib/env";
import { openBankAccount } from "@/lib/service/flow";

const DEMO = "01M9EEFGX634W5PAYMM2PBP6Y0";
const saved = {
  PEY_MODE: process.env.PEY_MODE,
  PEY_API_KEY: process.env.PEY_API_KEY,
  PEY_DEMO_BANK_ACCOUNT_ID: process.env.PEY_DEMO_BANK_ACCOUNT_ID,
  TEST_MODE: process.env.TEST_MODE,
};

afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  setPeyFetcher(null);
});

function live() {
  process.env.PEY_MODE = "live";
  process.env.PEY_API_KEY = "test-key";
  process.env.TEST_MODE = "on";
}

describe("cuenta demo de pey", () => {
  it("sin la variable, el cobro usa la cuenta guardada y exige que esté activa", () => {
    delete process.env.PEY_DEMO_BANK_ACCOUNT_ID;
    expect(outboundBankAccountId("cuenta-cancha")).toBe("cuenta-cancha");
    expect(outboundBankAccountId(null)).toBeUndefined();
    expect(accountCanReceive("pending")).toBe(false);
    expect(accountCanReceive("active")).toBe(true);
  });

  it("con la variable, push y QR van a esa cuenta y no se registra la CLABE", async () => {
    live();
    process.env.PEY_DEMO_BANK_ACCOUNT_ID = DEMO;
    expect(accountCanReceive("pending")).toBe(true);
    const bodies: unknown[] = [];
    let calls = 0;
    setPeyFetcher(async (_url, init) => {
      calls += 1;
      bodies.push(JSON.parse(String(init?.body)));
      const url = String(_url);
      if (url.endsWith("/codi/pn")) {
        return new Response(JSON.stringify({ transactionId: "tx1", codiId: "c1" }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: "qr1", qrString: "{}", qrImage: null }), { status: 200 });
    });
    expect(chargeAmountCents(20_000)).toBe(1);
    await createPush({
      amountCents: chargeAmountCents(20_000),
      concept: "Reta",
      numRef: "1234567",
      metadata: { paymentId: "p1" },
      phone10: "5512345678",
      bankAccountId: "cuenta-del-capitan",
    });
    await createQr({
      amountCents: chargeAmountCents(20_000),
      concept: "Reta",
      numRef: "1234568",
      metadata: { paymentId: "p1" },
      bankAccountId: "cuenta-de-la-cancha",
    });
    expect(bodies).toEqual([
      expect.objectContaining({ bankAccountId: DEMO, amount: 0.01, phoneNumber: "5512345678" }),
      expect.objectContaining({ bankAccountId: DEMO, amount: 0.01 }),
    ]);
    const account = await openBankAccount({ alias: "Beto", name: "Beto", clabe: "012180001111111119", existingId: null });
    expect(account).toEqual({ id: DEMO, codiStatus: "active" });
    expect(calls).toBe(2);
  });
});

function depositFixture(): Data {
  const data = emptyData();
  const now = "2026-12-10T03:00:00.000Z";
  data.users.push({
    id: "cap",
    role: "captain",
    name: "Beto",
    email: "beto@example.com",
    phone10: "5511111111",
    passwordHash: null,
    passwordSalt: null,
    clabe: "012180001111111119",
    peyBankAccountId: null,
    codiStatus: "pending",
    createdAt: now,
  });
  data.courts.push({
    id: "c1",
    ownerId: "own",
    name: "Fut 7 Dummy 1",
    venue: "Dirección dummy, no real",
    sport: "futbol",
    label: "FUT 7",
    hourlyPriceCents: 45_000,
    depositCents: 15_000,
    availability: null,
    opensHour: 8,
    closesHour: 22,
    clabe: "012180007171717175",
    peyBankAccountId: null,
    codiStatus: "active",
    active: true,
    createdAt: now,
  });
  data.teams.push({ id: "t1", name: "Halcones", captainId: "cap", createdAt: now });
  data.reservations.push({
    id: "r1",
    teamId: "t1",
    courtId: "c1",
    captainId: "cap",
    startsAt: "2026-12-11T03:00:00.000Z",
    endsAt: "2026-12-11T04:00:00.000Z",
    totalCents: 45_000,
    depositCents: 15_000,
    playerCount: 1,
    paymentMode: "captain",
    status: "draft",
    claimExpiresAt: null,
    claimedAt: null,
    confirmedAt: null,
    failedAt: null,
    sharesIssuedAt: null,
    createdAt: now,
  });
  data.payments.push(charge("dep", "deposit", "tx-dep"));
  return data;
}

function charge(id: string, kind: "deposit" | "share", transactionId: string | null, qrId: string | null = null): Payment {
  return {
    id,
    reservationId: "r1",
    playerId: kind === "share" ? "p1" : null,
    kind,
    amountCents: kind === "deposit" ? 15_000 : 30_000,
    chargeCents: 1,
    status: "sent",
    payee: kind === "deposit" ? "owner" : "captain",
    numRef: "1234567",
    concept: "Reta",
    peyTransactionId: transactionId,
    peyCodiId: transactionId,
    peyQrId: qrId,
    qrString: null,
    qrImage: null,
    bankAccountId: DEMO,
    payerClabe: null,
    trackingKey: null,
    datePaid: null,
    chargeExpiresAt: "2026-12-10T03:06:00.000Z",
    attempt: 1,
    createdAt: "2026-12-10T03:00:00.000Z",
  };
}

describe("conciliación con pey", () => {
  it("marca el apartado pagado, aparta la hora y avisa", async () => {
    live();
    setPeyFetcher(async () => Response.json({ id: "tx-dep", status: "PAID", amount: 0.01, metadata: { clabe: "012180015826225713", trackingKey: "019" }, datePaid: 1790724758 }));
    const { data, results } = await reconcileData(depositFixture(), "2026-12-10T03:10:00.000Z");
    expect(results).toEqual(["deposit_claimed"]);
    expect(data.reservations[0]?.status).toBe("claimed");
    expect(data.payments[0]?.status).toBe("paid");
    expect(data.payments[0]?.payerClabe).toBe("012180015826225713");
    expect(data.notices.some((notice) => notice.kind === "claimed")).toBe(true);
  });

  it("si la notificación sigue pendiente, usa el QR pagado y no toca un cobro abierto", async () => {
    live();
    const data = depositFixture();
    data.reservations[0]!.status = "claimed";
    data.reservations[0]!.sharesIssuedAt = "2026-12-10T03:00:00.000Z";
    data.payments[0]!.status = "paid";
    data.payments.push(charge("s1", "share", "tx-share", "qr-share"));
    data.payments.push(charge("s2", "share", "tx-open", null));
    setPeyFetcher(async (url) => {
      const path = String(url);
      if (path.includes("/transaction/codi/qr/qr-share")) {
        return Response.json({ items: [{ id: "tx-from-qr", status: "PAID", amount: 0.01 }] });
      }
      if (path.endsWith("/transaction/tx-open")) {
        return Response.json({ id: "tx-open", status: "PENDING", amount: 0.01 });
      }
      return Response.json({ id: "tx-share", status: "PENDING", amount: 0.01 });
    });
    const reconciled = await reconcileData(data, "2026-12-10T03:10:00.000Z");
    expect(reconciled.data.payments.find((item) => item.id === "s1")?.status).toBe("paid");
    expect(reconciled.data.payments.find((item) => item.id === "s1")?.peyTransactionId).not.toBe("tx-from-qr");
    expect(reconciled.data.payments.find((item) => item.id === "s2")?.status).toBe("sent");
    expect(reconciled.results).toEqual(["paid"]);
  });

  it("un intento anterior pagado cuenta aunque el último siga pendiente", async () => {
    live();
    const data = depositFixture();
    data.reservations[0]!.status = "claimed";
    data.reservations[0]!.claimExpiresAt = "2026-12-10T05:00:00.000Z";
    data.reservations[0]!.sharesIssuedAt = "2026-12-10T03:00:00.000Z";
    data.payments[0]!.status = "paid";
    data.payments.push(charge("s1", "share", "tx-new", null));
    data.attempts.push({
      id: "a-old",
      paymentId: "s1",
      transactionId: "tx-old",
      qrId: null,
      numRef: "175272",
      expiresAt: "2026-12-10T03:06:00.000Z",
      createdAt: "2026-12-10T03:00:00.000Z",
    });
    setPeyFetcher(async (url) => {
      const path = String(url);
      if (path.endsWith("/transaction/tx-old")) return Response.json({ id: "tx-old", status: "PAID", amount: 0.01 });
      return Response.json({ id: "tx-new", status: "PENDING", amount: 0.01 });
    });
    const reconciled = await reconcileData(data, "2026-12-10T03:10:00.000Z");
    expect(reconciled.data.payments.find((item) => item.id === "s1")?.status).toBe("paid");
  });

  it("si la notificación falla, el QR se puede crear aparte", async () => {
    live();
    process.env.PEY_DEMO_BANK_ACCOUNT_ID = DEMO;
    setPeyFetcher(async (url) => {
      if (String(url).endsWith("/codi/pn")) {
        return new Response(
          JSON.stringify({ error: { type: "CREATE_CODI_PN_ERROR", message: "El teléfono no está registrado en Banxico" } }),
          { status: 400 },
        );
      }
      return Response.json({ id: "qr-live", qrString: "0".repeat(40), qrImage: null });
    });
    await expect(
      createPush({
        amountCents: 1,
        concept: "Reta",
        numRef: "1234567",
        metadata: { paymentId: "p1" },
        phone10: "5591000041",
        bankAccountId: "otra",
      }),
    ).rejects.toBeInstanceOf(PeyError);
    const qr = await createQr({
      amountCents: 1,
      concept: "Reta",
      numRef: "1234568",
      metadata: { paymentId: "p1" },
      bankAccountId: "otra",
    });
    expect(qr.qrId).toBe("qr-live");
    expect(pushFailureMessage(new PeyError(400, "CREATE_CODI_PN_ERROR", "El teléfono no está registrado en Banxico"))).toMatch(/no está en CoDi/);
    expect(paymentHint({ status: "pending", peyTransactionId: null, qrImage: null, chargeExpiresAt: null })).toBeNull();
    expect(paymentHint({ status: "expired", peyTransactionId: null, qrImage: null, chargeExpiresAt: null })).toMatch(/Genera el código/);
    expect(paymentHint({ status: "sent", peyTransactionId: "tx", qrImage: null, chargeExpiresAt: null })).toMatch(/Te mandamos la notificación/);
    expect(paymentHint({ status: "sent", peyTransactionId: "tx", qrImage: null, chargeExpiresAt: "2020-01-01T00:00:00.000Z" })).toMatch(/ya caducó/);
  });

  it("no abre otro cobro mientras el anterior sigue vivo", () => {
    const now = "2026-12-10T18:00:00.000Z";
    const open = "2026-12-10T18:06:00.000Z";
    const past = "2026-12-10T17:50:00.000Z";
    expect(replacementAllowed({ status: "sent", peyTransactionId: "tx", peyQrId: null, chargeExpiresAt: open }, now)).toBe("still_open");
    expect(replacementAllowed({ status: "sent", peyTransactionId: "tx", peyQrId: "qr", chargeExpiresAt: null }, now)).toBe("still_open");
    expect(replacementAllowed({ status: "sent", peyTransactionId: "tx", peyQrId: null, chargeExpiresAt: past }, now)).toBe("ready");
    expect(replacementAllowed({ status: "expired", peyTransactionId: null, peyQrId: null, chargeExpiresAt: null }, now)).toBe("ready");
    expect(replacementAllowed({ status: "paid", peyTransactionId: "tx", peyQrId: null, chargeExpiresAt: past }, now)).toBe("paid");
    expect(replacementAllowed({ status: "sent", peyTransactionId: null, peyQrId: "qr", chargeExpiresAt: open }, now)).toBe("still_open");
  });
});
