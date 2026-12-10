import { ensureAnnouncements, applyToState } from "@/lib/domain/apply";
import type { Attempt, Data, FlowResult, IncomingPayment, Payment } from "@/lib/domain/model";
import { getQrTransactions, getTransaction, type PeyTransaction } from "@/lib/pey/client";

const OPEN = new Set(["pending", "sent", "expired"]);

export function openCharges(payments: Payment[], reservationId?: string): Payment[] {
  return payments.filter(
    (payment) =>
      OPEN.has(payment.status) &&
      (payment.peyTransactionId || payment.peyQrId) &&
      (reservationId === undefined || payment.reservationId === reservationId),
  );
}

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  const found = new Set<string>();
  for (const id of ids) {
    if (id && !id.startsWith("mock_")) found.add(id);
  }
  return [...found];
}

/** Push ids first, including earlier resends, then every QR. A paid older attempt still counts. */
export async function findPaidCharge(
  payment: Pick<Payment, "peyTransactionId" | "peyQrId">,
  attempts: Pick<Attempt, "transactionId" | "qrId">[] = [],
): Promise<PeyTransaction | null> {
  for (const id of uniqueIds([payment.peyTransactionId, ...attempts.map((attempt) => attempt.transactionId)])) {
    try {
      const transaction = await getTransaction(id);
      if (transaction.status === "PAID") return transaction;
    } catch (error) {
      console.error("[pey] no se pudo consultar la notificación", error);
    }
  }
  for (const qrId of uniqueIds([payment.peyQrId, ...attempts.map((attempt) => attempt.qrId)])) {
    try {
      const items = await getQrTransactions(qrId);
      const paid = items.find((item) => item.status === "PAID");
      if (paid) return paid;
    } catch (error) {
      console.error("[pey] no se pudo consultar el código", error);
    }
  }
  return null;
}

export function eventForPaid(
  payment: Payment,
  hit: PeyTransaction,
  attempts: Pick<Attempt, "transactionId">[] = [],
): IncomingPayment {
  const pushIds = new Set(uniqueIds([payment.peyTransactionId, ...attempts.map((attempt) => attempt.transactionId)]));
  const fromPush = pushIds.has(hit.id);
  return {
    webhookId: `reconcile_${hit.id}`,
    type: fromPush ? "codi.pn.payment_received" : "codi.qr.payment_received",
    transactionId: hit.id,
    codiQrId: fromPush ? undefined : payment.peyQrId ?? undefined,
    paymentId: payment.id,
    amountCents: hit.amountCents,
    payerClabe: hit.payerClabe,
    trackingKey: hit.trackingKey,
    datePaid: hit.datePaid,
  };
}

/**
 * Marks paid charges on an in-memory snapshot and writes the same notices
 * the webhook would write. Share charges are issued by the caller when the
 * result is deposit_claimed.
 */
export async function reconcileData(
  data: Data,
  now: string,
  claimSeconds = 3600,
): Promise<{ data: Data; results: FlowResult[] }> {
  let current = data;
  const results: FlowResult[] = [];
  const ids = openCharges(current.payments).map((payment) => payment.id);
  for (const id of ids) {
    const payment = current.payments.find((item) => item.id === id);
    if (!payment || !OPEN.has(payment.status)) continue;
    const attempts = current.attempts.filter((attempt) => attempt.paymentId === payment.id);
    const hit = await findPaidCharge(payment, attempts);
    if (!hit) continue;
    const next = applyToState(current, eventForPaid(payment, hit, attempts), now, claimSeconds);
    current = next.data;
    results.push(next.result);
    if (next.result !== "duplicate" && next.result !== "ignored" && next.result !== "unknown_charge") {
      ensureAnnouncements(current, payment.reservationId, now);
    }
  }
  return { data: current, results };
}
