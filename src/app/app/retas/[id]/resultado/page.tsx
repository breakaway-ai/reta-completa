import Link from "next/link";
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
          <h2 className="font-display text-2xl font-semibold">Falta un pago al dueño</h2>
          <p className="mt-2">
            Transfiere {formatMXN(payout.amountCents)} a la CLABE {payout.payeeClabe} con la referencia «{payout.reference}».
          </p>
          <form action={payoutAction} className="mt-4">
            <input type="hidden" name="reservationId" value={id} />
            <button className="btn btn-primary">Ya le pagué al dueño</button>
          </form>
        </section>
      ) : null}
      {reservation.status === "confirmed" && payout?.status === "paid" ? (
        <p className="card p-5 font-semibold">El pago al dueño quedó registrado. Reta completa.</p>
      ) : null}
      {reservation.status === "confirmed" && payout?.status === "not_required" ? (
        <p className="card p-5">El dueño ya recibió el apartado y cada parte. No hace falta otra transferencia.</p>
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
        <p className="text-tinta-suave">Todavía no cierra. El tablero sigue contando los pagos.</p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {notices.map((notice) => (
          <li key={notice.id} className="rounded-2xl bg-crema px-4 py-3 text-sm">
            {notice.body}
          </li>
        ))}
      </ul>
      <Link className="btn btn-ghost w-fit" href={`/app/retas/${id}`}>
        Volver al tablero
      </Link>
    </main>
  );
}
