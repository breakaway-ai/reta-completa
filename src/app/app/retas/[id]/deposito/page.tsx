import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/current";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";
import { cancelAction } from "@/app/app/actions";

export default async function DepositPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("captain");
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) notFound();
  const bundle = reservationBundle(data, id);
  if (!bundle?.deposit) notFound();
  const next = `/app/retas/${id}/deposito`;
  return (
    <main className="flex max-w-xl flex-col gap-4">
      <LiveRefresh href={next} />
      <p className="text-sm font-extrabold text-cancha uppercase">Apartado</p>
      <h1 className="font-display text-4xl font-semibold">Págale al dueño para tomar la hora</h1>
      <p className="text-tinta-suave">
        El cobro le llega a tu app del banco. En cuanto cae, {bundle.team?.name} tiene una hora para juntar las partes y la cancha queda apartada.
      </p>
      <PayBox
        payment={bundle.deposit}
        next={next}
        title={bundle.deposit.status === "paid" ? "Apartado recibido" : "Tu apartado"}
        detail={bundle.court ? `Entra a la cuenta de ${bundle.court.name}.` : "Entra a la cuenta del dueño."}
      />
      {bundle.deposit.status === "paid" ? (
        <Link className="btn btn-primary" href={`/app/retas/${id}`}>
          Ver el tablero del equipo
        </Link>
      ) : null}
      {bundle.reservation.status === "draft" ? (
        <form action={cancelAction}>
          <input type="hidden" name="reservationId" value={id} />
          <button className="btn btn-ghost">Cancelar borrador</button>
        </form>
      ) : null}
    </main>
  );
}
