import { peyMode } from "@/lib/env";
import { simulatePayment } from "@/lib/service/flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Solo con PEY_MODE=mock. Firma un webhook y pasa por el mismo handler que producción. */
export async function POST(request: Request) {
  if (peyMode() !== "mock") return Response.json({ error: "solo en PEY_MODE=mock" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { paymentId?: string } | null;
  if (!body?.paymentId) return Response.json({ error: "falta paymentId" }, { status: 400 });
  await simulatePayment(body.paymentId);
  return Response.json({ ok: true });
}
