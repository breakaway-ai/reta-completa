import { ensureAnnouncements, applyToState } from "@/lib/domain/apply";
import type { Data, FlowResult, IncomingPayment, Payment } from "@/lib/domain/model";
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

/** Asks pey whether a push or its QR was paid. A pending push still checks the QR. */
export async function findPaidCharge(payment: Pick<Payment, "peyTransactionId" | "peyQrId">): Promise<PeyTransaction | null> {
  if (payment.peyTransactionId) {
    try {
      const transaction = await getTransaction(payment.peyTransactionId);
      if (transaction.status === "PAID") return transaction;
    } catch (error) {
      console.error("[pey] no se pudo consultar la notificación", error);
    }
  }
  if (payment.peyQrId) {
    try {
      const items = await getQrTransactions(payment.peyQrId);
      return items.find((item) => item.status === "PAID") ?? null;
    } catch (error) {
      console.error("[pey] no se pudo consultar el código", error);
    }
  }
  return null;
}

export function eventForPaid(payment: Payment, hit: PeyTransaction): IncomingPayment {
  const fromPush = hit.id === payment.peyTransactionId;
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
    const hit = await findPaidCharge(payment);
    if (!hit) continue;
    const next = applyToState(current, eventForPaid(payment, hit), now, claimSeconds);
    current = next.data;
    results.push(next.result);
    if (next.result !== "duplicate" && next.result !== "ignored" && next.result !== "unknown_charge") {
      ensureAnnouncements(current, payment.reservationId, now);
    }
  }
  return { data: current, results };
}
