import { applyRawWebhook } from "@/lib/service/flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = await request.text();
  const outcome = await applyRawWebhook(raw, request.headers);
  return Response.json(outcome.body, { status: outcome.status });
}
