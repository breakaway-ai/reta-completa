import { describe, expect, it } from "vitest";
import { applyToState, expireDue, paidCount } from "./apply";
import type { Data, IncomingPayment, Payment, Reservation } from "./model";
import { emptyData } from "./model";

const NOW = "2026-12-10T03:00:00.000Z";
const LATER = "2026-12-10T04:00:01.000Z";

function payment(partial: Partial<Payment> & Pick<Payment, "id" | "kind">): Payment {
  return {
    reservationId: "r1",
    playerId: partial.kind === "deposit" ? null : partial.id,
    amountCents: partial.kind === "deposit" ? 20_000 : 40_000,
    chargeCents: partial.kind === "deposit" ? 20_000 : 40_000,
    status: "sent",
    payee: partial.kind === "deposit" ? "owner" : "captain",
    numRef: "1234567",
    concept: "Reta jueves 9 pm - Halcones",
    peyTransactionId: partial.id,
    peyCodiId: null,
    peyQrId: null,
    qrString: null,
    qrImage: null,
    bankAccountId: "ba",
    payerClabe: null,
    trackingKey: null,
    datePaid: null,
    chargeExpiresAt: NOW,
    attempt: 1,
    createdAt: NOW,
    ...partial,
  };
}

function reservation(partial: Partial<Reservation> = {}): Reservation {
  return {
    id: "r1",
    teamId: "t1",
    courtId: "c1",
    captainId: "cap",
    startsAt: "2026-12-11T03:00:00.000Z",
    endsAt: "2026-12-11T04:00:00.000Z",
    totalCents: 100_000,
    depositCents: 20_000,
    playerCount: 2,
    paymentMode: "captain",
    status: "claimed",
    claimExpiresAt: "2026-12-10T04:00:00.000Z",
    claimedAt: NOW,
    confirmedAt: null,
    failedAt: null,
    sharesIssuedAt: NOW,
    createdAt: NOW,
    ...partial,
  };
}

function fixture(): Data {
  const data = emptyData();
  data.users.push(
    {
      id: "cap",
      role: "captain",
      name: "Beto",
      email: "beto@reta.completa",
      phone10: "5511111111",
      passwordHash: null,
      passwordSalt: null,
      clabe: "012180001111111119",
      peyBankAccountId: "ba-cap",
      codiStatus: "active",
      createdAt: NOW,
    },
    {
      id: "own",
      role: "owner",
      name: "Lupe",
      email: "lupe@reta.completa",
      phone10: "5522222222",
      passwordHash: null,
      passwordSalt: null,
      clabe: "014027000222222224",
      peyBankAccountId: "ba-own",
      codiStatus: "active",
      createdAt: NOW,
    },
  );
  data.courts.push({
    id: "c1",
    ownerId: "own",
    name: "Cancha Norte",
    venue: "Norte",
    sport: "futbol",
    label: null,
    hourlyPriceCents: 100_000,
    depositCents: 20_000,
    availability: "Próximos 7 días, 8:00–22:00",
    opensHour: 8,
    closesHour: 22,
    clabe: "014027000222222224",
    peyBankAccountId: "ba-own",
    codiStatus: "active",
    active: true,
    createdAt: NOW,
  });
  data.teams.push({ id: "t1", name: "Halcones", captainId: "cap", createdAt: NOW });
  data.players.push(
    { id: "p1", name: "Ana", phone10: "5533333333", email: null, createdBy: "cap", createdAt: NOW },
    { id: "p2", name: "Luis", phone10: "5544444444", email: null, createdBy: "cap", createdAt: NOW },
  );
  data.members.push(
    { teamId: "t1", playerId: "p1" },
    { teamId: "t1", playerId: "p2" },
  );
  data.reservations.push(reservation());
  data.payments.push(
    payment({ id: "dep", kind: "deposit", status: "paid", peyTransactionId: "TD", payee: "owner" }),
    payment({ id: "s1", kind: "share", playerId: "p1", peyTransactionId: "T1", createdAt: "2026-12-10T03:00:01.000Z" }),
    payment({ id: "s2", kind: "share", playerId: "p2", peyTransactionId: "T2", createdAt: "2026-12-10T03:00:02.000Z" }),
  );
  return data;
}

function incoming(partial: Partial<IncomingPayment> & Pick<IncomingPayment, "webhookId" | "transactionId">): IncomingPayment {
  return {
    type: "codi.pn.payment_received",
    amountCents: 40_000,
    payerClabe: "012180015826225713",
    datePaid: "2026-12-10T03:00:05.000Z",
    ...partial,
  };
}

describe("webhook idempotency", () => {
  it("marca una parte una sola vez por webhook-id y por transactionId", () => {
    const event = incoming({ webhookId: "w1", transactionId: "T1" });
    const first = applyToState(fixture(), event, NOW, 3600);
    expect(first.result).toBe("paid");
    expect(paidCount(first.data, "r1")).toEqual({ paid: 1, total: 2 });
    expect(first.data.payments.find((item) => item.id === "s1")?.payerClabe).toBe("012180015826225713");

    const again = applyToState(first.data, event, NOW, 3600);
    expect(again.result).toBe("duplicate");
    expect(again.data).toBe(first.data);
    expect(paidCount(again.data, "r1").paid).toBe(1);

    const otherDelivery = applyToState(
      first.data,
      incoming({ webhookId: "w1-bis", transactionId: "T1" }),
      NOW,
      3600,
    );
    expect(otherDelivery.result).toBe("duplicate");
    expect(paidCount(otherDelivery.data, "r1").paid).toBe(1);
  });

  it("cuenta dos pagos con el mismo datePaid", () => {
    const sameSecond = "2026-12-10T03:00:05.000Z";
    const first = applyToState(fixture(), incoming({ webhookId: "w1", transactionId: "T1", datePaid: sameSecond }), NOW, 3600);
    const second = applyToState(
      first.data,
      incoming({ webhookId: "w2", transactionId: "T2", datePaid: sameSecond }),
      NOW,
      3600,
    );
    expect(second.result).toBe("confirmed");
    expect(paidCount(second.data, "r1")).toEqual({ paid: 2, total: 2 });
    const paid = second.data.payments.filter((item) => item.kind === "share");
    expect(new Set(paid.map((item) => item.datePaid)).size).toBe(1);
    expect(paid.map((item) => item.status)).toEqual(["paid", "paid"]);
  });

  it("no aplica un monto menor y deja el segundo cobro del mismo QR como extra", () => {
    const low = applyToState(
      fixture(),
      incoming({ webhookId: "w-low", transactionId: "T1", amountCents: 1 }),
      NOW,
      3600,
    );
    expect(low.result).toBe("amount_mismatch");
    expect(low.data.payments.find((item) => item.id === "s1")?.status).toBe("sent");

    const paid = applyToState(fixture(), incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const extra = applyToState(
      paid.data,
      {
        webhookId: "w-extra",
        type: "codi.qr.payment_received",
        transactionId: "T-extra",
        codiQrId: "QR1",
        paymentId: "s1",
        amountCents: 40_000,
      },
      NOW,
      3600,
    );
    expect(extra.result).toBe("extra_payment");
    expect(paidCount(extra.data, "r1").paid).toBe(1);
  });
});

describe("claim, confirm and payout", () => {
  it("el apartado aparta la cancha y el último pago confirma con payout al dueño", () => {
    const data = fixture();
    data.reservations[0] = reservation({
      status: "draft",
      claimExpiresAt: null,
      claimedAt: null,
      sharesIssuedAt: null,
    });
    data.payments = [payment({ id: "dep", kind: "deposit", peyTransactionId: "TD", amountCents: 20_000, chargeCents: 20_000 })];
    const claimed = applyToState(
      data,
      incoming({ webhookId: "wd", transactionId: "TD", amountCents: 20_000 }),
      NOW,
      3600,
    );
    expect(claimed.result).toBe("deposit_claimed");
    expect(claimed.data.reservations[0]?.status).toBe("claimed");
    expect(claimed.data.reservations[0]?.claimExpiresAt).toBe("2026-12-10T04:00:00.000Z");

    const ready = fixture();
    const mid = applyToState(ready, incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const done = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    expect(done.result).toBe("confirmed");
    expect(done.data.reservations[0]?.status).toBe("confirmed");
    expect(done.data.payouts[0]).toMatchObject({
      amountCents: 80_000,
      reference: "Halcones",
      payeeClabe: "014027000222222224",
      status: "pending",
    });
    expect(done.data.notices.some((item) => item.channel === "whatsapp" && item.audience === "captain")).toBe(true);
  });

  it("en modo directo con apartado que cubre al capitán no hay cierre", () => {
    const data = fixture();
    data.reservations[0]!.paymentMode = "direct";
    data.reservations[0]!.depositCents = 50_000;
    const mid = applyToState(data, incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const done = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    expect(done.data.payouts[0]?.status).toBe("not_required");
    expect(done.data.payouts[0]?.amountCents).toBe(0);
  });

  it("la parte del capitán cubierta no se cobra y sí cuenta para cerrar", () => {
    const data = fixture();
    data.players[0]!.phone10 = "5511111111";
    data.payments[1]!.status = "covered";
    const done = applyToState(data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    expect(done.result).toBe("confirmed");
    expect(paidCount(done.data, "r1")).toEqual({ paid: 2, total: 2 });
  });
});

describe("expiry and penalty", () => {
  it("si se acaba la hora suelta la cancha, deja el apartado como pena y marca reembolsos", () => {
    const data = fixture();
    data.payments[1]!.status = "paid";
    const { data: next, expiredIds } = expireDue(data, LATER);
    expect(expiredIds).toEqual(["r1"]);
    expect(next.reservations[0]?.status).toBe("failed");
    expect(next.penalties[0]?.amountCents).toBe(20_000);
    expect(next.payments.find((item) => item.id === "s1")?.status).toBe("refund_due");
    expect(next.payments.find((item) => item.id === "s2")?.status).toBe("sent");
    const second = expireDue(next, LATER);
    expect(second.expiredIds).toEqual([]);
    expect(second.data.penalties).toHaveLength(1);
  });

  it("un pago que llega tarde no revive la reta y queda para reembolso", () => {
    const expired = expireDue(fixture(), LATER).data;
    const late = applyToState(expired, incoming({ webhookId: "late", transactionId: "T2" }), LATER, 3600);
    expect(late.result).toBe("late_refund");
    expect(late.data.reservations[0]?.status).toBe("failed");
    expect(late.data.payments.find((item) => item.id === "s2")?.status).toBe("refund_due");
  });

  it("sí falla una reta confirmada si el cierre del capitán sigue pendiente", () => {
    const mid = applyToState(fixture(), incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const done = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    expect(done.data.payouts[0]?.status).toBe("pending");
    const after = expireDue(done.data, LATER);
    expect(after.expiredIds).toEqual(["r1"]);
    expect(after.data.reservations[0]?.status).toBe("failed");
    expect(after.data.payments.find((item) => item.id === "s1")?.status).toBe("refund_due");
  });

  it("no falla una reta confirmada si el cierre no hacía falta", () => {
    const data = fixture();
    data.reservations[0]!.paymentMode = "direct";
    data.reservations[0]!.depositCents = 50_000;
    const mid = applyToState(data, incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const done = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    expect(done.data.payouts[0]?.status).toBe("not_required");
    const after = expireDue(done.data, LATER);
    expect(after.expiredIds).toEqual([]);
    expect(after.data.reservations[0]?.status).toBe("confirmed");
  });

  it("no falla una reta confirmada si el capitán ya pagó el cierre", () => {
    const mid = applyToState(fixture(), incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const done = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), NOW, 3600);
    done.data.payouts[0]!.status = "paid";
    done.data.payouts[0]!.paidAt = NOW;
    const after = expireDue(done.data, LATER);
    expect(after.expiredIds).toEqual([]);
    expect(after.data.reservations[0]?.status).toBe("confirmed");
  });

  it("el último pago en el mismo instante del vencimiento ya no confirma", () => {
    const atExpiry = "2026-12-10T04:00:00.000Z";
    const mid = applyToState(fixture(), incoming({ webhookId: "w1", transactionId: "T1" }), NOW, 3600);
    const late = applyToState(mid.data, incoming({ webhookId: "w2", transactionId: "T2" }), atExpiry, 3600);
    expect(late.result).toBe("late_refund");
    expect(late.data.reservations[0]?.status).toBe("failed");
    expect(late.data.payouts).toHaveLength(0);
  });
});
