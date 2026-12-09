import { describe, expect, it } from "vitest";
import { Webhook } from "standardwebhooks";
import { verifyPeyWebhook } from "./webhook";

const SECRET = process.env.PEY_WEBHOOK_SECRET!;

function signed(payload: object, id = "msg_1") {
  const body = JSON.stringify(payload);
  const now = new Date();
  const signature = new Webhook(SECRET).sign(id, now, body);
  const headers = new Headers({
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
    "webhook-signature": signature,
    "content-type": "application/json",
  });
  return { body, headers };
}

describe("verifyPeyWebhook", () => {
  it("lee el pago, la CLABE del pagador y no usa datePaid como identidad", () => {
    const { body, headers } = signed({
      type: "codi.pn.payment_received",
      transactionId: "T1",
      amount: 0.01,
      datePaid: 1790724758,
      metadata: {
        clabe: "012180015826225713",
        trackingKey: "0192191042",
        externalMetadata: { paymentId: "pay-1" },
      },
    });
    const event = verifyPeyWebhook(body, headers);
    expect(event).toMatchObject({
      webhookId: "msg_1",
      type: "codi.pn.payment_received",
      transactionId: "T1",
      amountCents: 1,
      payerClabe: "012180015826225713",
      paymentId: "pay-1",
    });
    expect(event.datePaid).toBe(new Date(1790724758 * 1000).toISOString());
  });

  it("rechaza un cuerpo alterado y una petición sin firma", () => {
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "T1", amount: 1 });
    expect(() => verifyPeyWebhook(body.replace('"amount":1', '"amount":0.01'), headers)).toThrow();
    expect(() => verifyPeyWebhook("{}", new Headers())).toThrow();
  });
});
