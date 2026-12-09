import { currentUser } from "@/lib/auth/current";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  const { id } = await context.params;
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) return Response.json({ error: "no" }, { status: 404 });
  const bundle = reservationBundle(data, id);
  if (!bundle) return Response.json({ error: "no" }, { status: 404 });
  return Response.json({
    status: bundle.reservation.status,
    progress: bundle.progress,
    claimExpiresAt: bundle.reservation.claimExpiresAt,
    payments: bundle.payments.map((payment) => ({
      id: payment.id,
      kind: payment.kind,
      status: payment.status,
      amountCents: payment.amountCents,
      playerId: payment.playerId,
    })),
  });
}
