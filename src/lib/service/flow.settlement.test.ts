import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/auth/passwords";
import { emptyData, type Data, type Payment } from "@/lib/domain/model";

const RID = "11111111-1111-4111-8111-111111111111";
const SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

const insertSettlementPayment = vi.fn();
const chargeContext = vi.fn();
const withRemote = vi.fn();
const createPush = vi.fn();

vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    ...actual,
    dataMode: () => "supabase" as const,
    hasServiceRole: () => false,
    peyMode: () => "mock" as const,
    requirePeyWebhookSecret: () => SECRET,
  };
});

vi.mock("@/lib/data/remote", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/data/remote")>();
  return {
    ...actual,
    insertSettlementPayment,
    chargeContext,
    withRemote,
    secretDenied: actual.secretDenied,
  };
});

vi.mock("@/lib/pey/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pey/client")>();
  return {
    ...actual,
    createPush,
  };
});

function settlementPayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: "settlement-1",
    reservationId: RID,
    playerId: null,
    kind: "settlement",
    amountCents: 20_000,
    chargeCents: 20_000,
    status: "pending",
    payee: "owner",
    numRef: "1234567",
    concept: "Cierre",
    peyTransactionId: null,
    peyCodiId: null,
    peyQrId: null,
    qrString: null,
    qrImage: null,
    bankAccountId: "ba-court",
    payerClabe: null,
    trackingKey: null,
    datePaid: null,
    chargeExpiresAt: null,
    attempt: 0,
    createdAt: "2026-12-10T18:00:00.000Z",
    ...overrides,
  };
}

function confirmedContext(settlement?: {
  status: string;
  attempt?: number;
  peyTransactionId?: string | null;
}) {
  const payments: {
    id: string;
    playerId: string | null;
    kind: string;
    status: string;
    amountCents: number;
    attempt?: number;
    peyTransactionId?: string | null;
  }[] = [
    { id: "dep", playerId: null, kind: "deposit", status: "paid", amountCents: 25_000 },
    { id: "s1", playerId: "p1", kind: "share", status: "paid", amountCents: 45_000 },
  ];
  if (settlement) {
    payments.push({
      id: "settlement-1",
      playerId: null,
      kind: "settlement",
      status: settlement.status,
      amountCents: 20_000,
      attempt: settlement.attempt ?? 0,
      peyTransactionId: settlement.peyTransactionId ?? null,
    });
  }
  return {
    reservation: {
      id: RID,
      status: "confirmed",
      totalCents: 90_000,
      depositCents: 25_000,
      paymentMode: "direct" as const,
      playerCount: 1,
      startsAt: "2026-12-12T02:00:00.000Z",
      sharesIssuedAt: "2026-12-10T18:00:00.000Z",
      captainId: "cap",
      teamId: "team",
      courtId: "court",
    },
    teamName: "BREAKAWAY BASKET TEAM",
    captain: {
      id: "cap",
      name: "Beto",
      phone10: "5511111111",
      peyBankAccountId: "ba-cap",
      codiStatus: "pending" as const,
    },
    owner: { id: "own", name: "Lupe Canales", phone10: "5522222222" },
    court: {
      id: "court",
      name: "Básquet Dummy 1",
      clabe: "012180007575757579",
      peyBankAccountId: "ba-court",
    },
    players: [{ id: "p1", name: "Santir James", phone10: "5598765432", email: null }],
    shares: [
      {
        id: "s1",
        playerId: "p1",
        status: "paid",
        amountCents: 45_000,
        chargeCents: 45_000,
        numRef: "1",
        concept: "x",
        bankAccountId: "ba",
        peyTransactionId: "t1",
        peyQrId: null,
      },
    ],
    payments,
  };
}

describe("settlementShouldSend", () => {
  it("solo manda el primer envío en pending sin intento", async () => {
    const { settlementShouldSend } = await import("@/lib/service/flow");
    expect(settlementShouldSend(settlementPayment())).toBe(true);
    expect(settlementShouldSend(settlementPayment({ status: "sent", attempt: 1, peyTransactionId: "tx" }))).toBe(false);
    expect(settlementShouldSend(settlementPayment({ status: "expired", attempt: 1 }))).toBe(false);
    expect(settlementShouldSend(settlementPayment({ attempt: 1 }))).toBe(false);
    expect(settlementShouldSend(settlementPayment({ peyTransactionId: "tx" }))).toBe(false);
  });
});

const NOW = "2026-01-01T00:00:00.000Z";

function seedConfirmedStore(data: Data) {
  const ctx = confirmedContext();
  const capPw = hashPassword("x", "salt-cap");
  const ownPw = hashPassword("x", "salt-own");
  data.users.push(
    {
      id: "cap",
      role: "captain",
      name: "Beto",
      phone10: "5511111111",
      email: null,
      passwordHash: capPw.hash,
      passwordSalt: capPw.salt,
      peyBankAccountId: "ba-cap",
      codiStatus: "pending",
      clabe: null,
      createdAt: NOW,
    },
    {
      id: "own",
      role: "owner",
      name: "Lupe Canales",
      phone10: "5522222222",
      email: null,
      passwordHash: ownPw.hash,
      passwordSalt: ownPw.salt,
      peyBankAccountId: null,
      codiStatus: "pending",
      clabe: null,
      createdAt: NOW,
    },
  );
  data.courts.push({
    id: "court",
    ownerId: "own",
    name: "Básquet Dummy 1",
    venue: "Dummy",
    sport: "basquet",
    label: "BÁSQUET",
    hourlyPriceCents: 90_000,
    depositCents: 25_000,
    availability: null,
    opensHour: 8,
    closesHour: 22,
    clabe: "012180007575757579",
    peyBankAccountId: "ba-court",
    codiStatus: "active",
    active: true,
    createdAt: NOW,
  });
  data.teams.push({ id: "team", name: "BREAKAWAY BASKET TEAM", captainId: "cap", createdAt: NOW });
  data.players.push({ id: "p1", name: "Santir James", phone10: "5598765432", email: null, createdBy: "cap", createdAt: NOW });
  data.members.push({ teamId: "team", playerId: "p1" });
  data.reservations.push({
    id: RID,
    status: "confirmed",
    totalCents: ctx.reservation.totalCents,
    depositCents: ctx.reservation.depositCents,
    paymentMode: ctx.reservation.paymentMode,
    playerCount: ctx.reservation.playerCount,
    startsAt: ctx.reservation.startsAt,
    endsAt: "2026-12-12T04:00:00.000Z",
    sharesIssuedAt: ctx.reservation.sharesIssuedAt,
    captainId: ctx.reservation.captainId,
    teamId: ctx.reservation.teamId,
    courtId: ctx.reservation.courtId,
    createdAt: "2026-12-10T17:00:00.000Z",
    claimExpiresAt: null,
    claimedAt: null,
    confirmedAt: "2026-12-10T18:00:00.000Z",
    failedAt: null,
  });
  data.payments.push(
    settlementPayment({ id: "dep", kind: "deposit", status: "paid", amountCents: 25_000, chargeCents: 25_000 }),
    settlementPayment({ id: "s1", kind: "share", playerId: "p1", status: "paid", amountCents: 45_000, chargeCents: 45_000 }),
  );
}

describe("issueSettlement sin service role", () => {
  let remoteDraft: Data;

  beforeEach(() => {
    insertSettlementPayment.mockReset();
    chargeContext.mockReset();
    withRemote.mockReset();
    createPush.mockReset();
    process.env.PEY_WEBHOOK_SECRET = SECRET;
    remoteDraft = emptyData();
    seedConfirmedStore(remoteDraft);
    chargeContext.mockResolvedValue(confirmedContext());
    insertSettlementPayment.mockImplementation(async (_secret, _reservationId, row) => {
      const id = String(row.id);
      remoteDraft.payments.push(settlementPayment({ id }));
      return { id, status: "pending", amountCents: 20_000 };
    });
    withRemote.mockImplementation(async (fn: (data: Data) => unknown) => {
      const draft = structuredClone(remoteDraft);
      const result = await fn(draft);
      remoteDraft = draft;
      return result;
    });
    createPush.mockResolvedValue({
      transactionId: "mock_pn_settlement",
      codiId: "mock_pn_settlement",
      chargeExpiresAt: new Date(Date.now() + 360_000).toISOString(),
    });
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("crea el cierre con insert_settlement_payment y no inserta settlement por commit_session_diff", async () => {
    const settlementInserts: Data["payments"] = [];
    withRemote.mockImplementation(async (fn: (data: Data) => unknown) => {
      const draft = emptyData();
      await fn(draft);
      for (const payment of draft.payments) {
        if (payment.kind === "settlement") settlementInserts.push(payment);
      }
      return undefined;
    });

    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);

    expect(insertSettlementPayment).toHaveBeenCalledTimes(1);
    expect(settlementInserts).toHaveLength(0);
  });

  it("envía el CoDi una vez cuando el cierre se acaba de crear", async () => {
    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);
    expect(insertSettlementPayment).toHaveBeenCalledTimes(1);
    expect(withRemote).toHaveBeenCalled();
    expect(createPush).toHaveBeenCalledTimes(1);
  });

  it("no reenvía si el cierre existente ya está sent", async () => {
    chargeContext.mockResolvedValue(confirmedContext({ status: "sent", attempt: 1, peyTransactionId: "tx" }));
    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);
    expect(insertSettlementPayment).not.toHaveBeenCalled();
    expect(createPush).not.toHaveBeenCalled();
  });

  it("no reenvía si el cierre existente está expired", async () => {
    chargeContext.mockResolvedValue(confirmedContext({ status: "expired", attempt: 1 }));
    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);
    expect(createPush).not.toHaveBeenCalled();
  });

  it("sí envía una vez si el cierre pending nunca se mandó", async () => {
    chargeContext.mockResolvedValue(confirmedContext({ status: "pending", attempt: 0, peyTransactionId: null }));
    remoteDraft.payments.push(settlementPayment({ id: "settlement-1" }));
    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);
    expect(insertSettlementPayment).not.toHaveBeenCalled();
    expect(createPush).toHaveBeenCalledTimes(1);
  });
});