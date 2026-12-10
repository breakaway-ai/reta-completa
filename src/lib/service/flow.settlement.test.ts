import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyData, type Data } from "@/lib/domain/model";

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

function confirmedContext() {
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
    shares: [{ id: "s1", playerId: "p1", status: "paid", amountCents: 45_000, chargeCents: 45_000, numRef: "1", concept: "x", bankAccountId: "ba", peyTransactionId: "t1", peyQrId: null }],
    payments: [
      { id: "dep", playerId: null, kind: "deposit", status: "paid", amountCents: 25_000 },
      { id: "s1", playerId: "p1", kind: "share", status: "paid", amountCents: 45_000 },
    ],
  };
}

function sessionData(): Data {
  const data = emptyData();
  return data;
}

describe("issueSettlement sin service role", () => {
  beforeEach(() => {
    insertSettlementPayment.mockReset();
    chargeContext.mockReset();
    withRemote.mockReset();
    createPush.mockReset();
    process.env.PEY_WEBHOOK_SECRET = SECRET;
    chargeContext.mockResolvedValue(confirmedContext());
    insertSettlementPayment.mockResolvedValue({ id: "settlement-1", status: "pending", amountCents: 20_000 });
    withRemote.mockImplementation(async (fn: (data: Data) => unknown) => {
      const draft = sessionData();
      return fn(draft);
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
      const draft = sessionData();
      await fn(draft);
      for (const payment of draft.payments) {
        if (payment.kind === "settlement") settlementInserts.push(payment);
      }
      return undefined;
    });

    const { issueSettlement } = await import("@/lib/service/flow");
    await issueSettlement(RID);

    expect(insertSettlementPayment).toHaveBeenCalledTimes(1);
    expect(insertSettlementPayment.mock.calls[0]?.[0]).toBe(SECRET);
    expect(insertSettlementPayment.mock.calls[0]?.[1]).toBe(RID);
    expect(settlementInserts).toHaveLength(0);
  });
});