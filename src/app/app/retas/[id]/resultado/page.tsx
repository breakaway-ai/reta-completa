import Link from "next/link";
import { Emoji } from "@/components/emoji";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { clabeLast4 } from "@/lib/domain/clabe";
import { STATUS_LABEL } from "@/lib/domain/model";
import { claimClockApplies, expiresForClaimWindow, reservationFullyPaid, settlementPending } from "@/lib/domain/apply";
import { LostReservation, TakenCourt } from "@/components/taken-court";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ codigo?: string; aviso?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser();
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) notFound();
  const bundle = reservationBundle(data, id);
  if (!bundle) notFound();
  const { reservation, payout, settlement, penalty, team, notices, owner, court } = bundle;
  const next = `/app/retas/${id}/resultado`;
  const now = new Date().toISOString();
  const ownerName = owner?.name ?? "el dueño";
  const settlementOpen = settlement && settlement.status !== "paid" && settlement.status !== "covered";
  const settleDue = settlementPending(data, id);
  const allPaid = reservationFullyPaid(data, id);
  const lost = reservation.status === "failed" || reservation.status === "cancelled" || expiresForClaimWindow(data, reservation, now);
  const showClock = !lost && claimClockApplies(data, reservation) && reservation.claimExpiresAt;
  return (
    <main className="flex max-w-xl flex-col gap-4">
      <LiveRefresh href={next} />
      <p className="text-sm font-extrabold text-cancha uppercase">
        {lost ? "Perdiste tu reserva" : allPaid ? "Lista para jugar" : settleDue ? "Cierra con el dueño" : STATUS_LABEL[reservation.status]}
      </p>
      <h1 className="font-display text-4xl font-semibold">{team?.name}</h1>
      {lost ? <LostReservation detail={settleDue ? "Se acabó la hora y no cerraste con el dueño." : undefined} /> : null}
      {showClock ? <TakenCourt until={reservation.claimExpiresAt!} /> : null}
      {reservation.status === "confirmed" && settleDue && payout?.status === "pending" && settlementOpen && !lost ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-semibold">Ya casi. Cierra con el dueño</h2>
          <p className="text-tinta">
            Son {formatMXN(payout.amountCents)} para {ownerName}. Igual que el apartado: notificación CoDi o código QR.
          </p>
          <PayBox
            payment={settlement}
            next={next}
            title="Tu cierre"
            detail={court ? `Le cae a ${court.name}.` : `Le cae a ${ownerName}.`}
            qrError={query.codigo === "mal"}
            notice={query.aviso}
          />
        </section>
      ) : null}
      {reservation.status === "confirmed" && payout?.status === "pending" && !settlementOpen ? (
        <section className="tile flex flex-col items-center gap-2 px-5 py-6 text-center">
          <Emoji name="hourglass" alt="" size={72} />
          <h2 className="font-display text-2xl font-semibold text-tinta">Preparando tu cobro</h2>
          <p className="font-bold text-tinta">
            En un momento te llega el CoDi por {formatMXN(payout.amountCents)}. Si no cae, refresca esta pantalla.
          </p>
        </section>
      ) : null}
      {reservation.status === "confirmed" && allPaid ? (
        <section className="tile flex flex-col items-center gap-2 px-5 py-8 text-center">
          <Emoji name="party" alt="" size={96} />
          <h2 className="font-display text-4xl font-semibold text-tinta">¡Reta completa!</h2>
          <p className="font-bold text-tinta">
            {payout?.status === "paid" ? "El dueño ya tiene lo suyo." : "Todo quedó pagado."} Prepárense para el juego.
          </p>
        </section>
      ) : null}
      {reservation.status === "failed" ? (
        <section className="card p-5">
          <h2 className="font-display text-2xl font-semibold">No se armó</h2>
          <p className="mt-2 text-tinta-suave">
            La hora se liberó. El apartado de {formatMXN(penalty?.amountCents ?? reservation.depositCents)} se queda como pena
            {bundle.court ? ` (CLABE ···${clabeLast4(bundle.court.clabe)})` : ""}. Las partes ya pagadas quedan para reembolso manual.
          </p>
          <ul className="mt-3 text-sm">
            {bundle.payments
              .filter((payment) => payment.status === "refund_due")
              .map((payment) => (
                <li key={payment.id}>
                  {formatMXN(payment.amountCents)}
                  {payment.payerClabe ? ` · CLABE de quien pagó ${payment.payerClabe}` : ""}
                </li>
              ))}
          </ul>
        </section>
      ) : null}
      {reservation.status === "claimed" || reservation.status === "draft" ? (
        <section className="tile flex flex-col items-center gap-3 px-5 py-8 text-center">
          <Emoji name="hourglass" alt="" size={72} />
          <h2 className="font-display text-3xl font-semibold text-tinta">Todavía no cierra</h2>
          <p className="font-bold text-tinta">Falta que caigan las partes. Cuando todos paguen, aquí ves cómo quedó la reta.</p>
        </section>
      ) : null}
      <ul className="flex flex-col gap-2">
        {notices.map((notice) => (
          <li key={notice.id} className="rounded-2xl bg-crema px-4 py-3 text-sm">
            {notice.body}
          </li>
        ))}
      </ul>
      <Link className="btn btn-ghost mx-auto" href={`/app/retas/${id}`}>
        Volver a la reta
      </Link>
    </main>
  );
}