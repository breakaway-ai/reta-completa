import Link from "next/link";
import { Emoji } from "@/components/emoji";
import { notFound } from "next/navigation";
import { payoutAction } from "@/app/app/actions";
import { requireUser } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { clabeLast4 } from "@/lib/domain/clabe";
import { STATUS_LABEL } from "@/lib/domain/model";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) notFound();
  const bundle = reservationBundle(data, id);
  if (!bundle) notFound();
  const { reservation, payout, penalty, team, notices } = bundle;
  return (
    <main className="flex max-w-xl flex-col gap-4">
      <p className="text-sm font-extrabold text-cancha uppercase">{STATUS_LABEL[reservation.status]}</p>
      <h1 className="font-display text-4xl font-semibold">{team?.name}</h1>
      {reservation.status === "confirmed" && payout?.status === "pending" ? (
        <section className="card bg-menta p-5">
          <h2 className="font-display text-2xl font-semibold">Ya casi. Pásale al dueño</h2>
          <p className="mt-2">
            Son {formatMXN(payout.amountCents)} a la CLABE {payout.payeeClabe}. Pon de referencia «{payout.reference}».
          </p>
          <form action={payoutAction} className="mt-4">
            <input type="hidden" name="reservationId" value={id} />
            <button className="btn btn-primary btn-pop btn-lg w-full">Ya le pagué</button>
          </form>
        </section>
      ) : null}
      {reservation.status === "confirmed" && (payout?.status === "paid" || payout?.status === "not_required") ? (
        <section className="tile flex flex-col items-center gap-2 px-5 py-8 text-center">
          <Emoji name="party" alt="" size={96} />
          <h2 className="font-display text-4xl font-semibold text-tinta">¡Reta completa!</h2>
          <p className="font-bold text-tinta">{payout?.status === "paid" ? "El dueño ya tiene lo suyo." : "Todo quedó pagado."}</p>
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
