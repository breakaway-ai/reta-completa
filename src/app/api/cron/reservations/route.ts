import { cronAuthorized } from "@/lib/env";
import { expireAndResend } from "@/lib/service/flow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await expireAndResend();
  return Response.json(result);
}
