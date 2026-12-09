import { notFound } from "next/navigation";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

export default async function PlayerPayPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const data = await snapshot();
  const payment = data.payments.find((item) => item.id === paymentId);
  if (!payment || payment.kind !== "share") notFound();
  await prepareReservation(payment.reservationId);
  const fresh = await snapshot();
  const bundle = reservationBundle(fresh, payment.reservationId);
  const current = fresh.payments.find((item) => item.id === paymentId);
  const player = fresh.players.find((item) => item.id === payment.playerId);
  if (!bundle || !current || !player) notFound();
  const next = `/pagar/${paymentId}`;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 py-10">
      <LiveRefresh href={next} />
      <p className="font-display text-2xl font-semibold text-cancha-deep">Reta Completa</p>
      <h1 className="font-display text-4xl font-semibold">{player.name}</h1>
      <PayBox
        payment={current}
        next={next}
        title={current.status === "paid" ? "Listo, tu parte ya cayó" : `Tu parte de ${bundle.team?.name ?? "la reta"}`}
        detail="Si no te llegó la notificación al banco, paga con este código. No necesitas cuenta."
      />
    </main>
  );
}
