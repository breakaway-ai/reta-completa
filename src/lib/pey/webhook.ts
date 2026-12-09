import { Webhook } from "standardwebhooks";
import { pesosToCents } from "@/lib/domain/money";
import type { IncomingPayment } from "@/lib/domain/model";
import { requirePeyWebhookSecret } from "@/lib/env";

const str = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : undefined);

/** Checks the Standard Webhooks signature. Throws when it is not valid. */
export function verifyPeyWebhook(rawBody: string, headers: Headers, secret = requirePeyWebhookSecret()): IncomingPayment & { raw: unknown } {
  const webhookId = headers.get("webhook-id");
  if (!webhookId) throw new Error("Falta la cabecera webhook-id");
  const payload = new Webhook(secret).verify(rawBody, {
    "webhook-id": webhookId,
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  }) as Record<string, unknown> | null;
  const data = payload && typeof payload === "object" ? payload : {};
  const metadata = data.metadata && typeof data.metadata === "object" ? (data.metadata as Record<string, unknown>) : {};
  const external =
    metadata.externalMetadata && typeof metadata.externalMetadata === "object"
      ? (metadata.externalMetadata as Record<string, unknown>)
      : {};
  const datePaid = typeof data.datePaid === "number" ? new Date(data.datePaid * 1000).toISOString() : undefined;
  return {
    webhookId,
    type: str(data.type) ?? "unknown",
    transactionId: str(data.transactionId),
    codiQrId: str(data.codiQrId),
    paymentId: str(external.paymentId),
    amountCents: typeof data.amount === "number" ? pesosToCents(data.amount) : undefined,
    payerClabe: str(metadata.clabe) ?? null,
    trackingKey: str(metadata.trackingKey) ?? null,
    datePaid,
    raw: payload,
  };
}
