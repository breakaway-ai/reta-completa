import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";
import { cancelAction } from "@/app/app/actions";

export default async function DepositPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ codigo?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser();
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
      <h1 className="font-display text-4xl font-semibold">Aparta la hora</h1>
      <p className="text-tinta-suave">
        En cuanto caiga este pago, {bundle.team?.name} tiene una hora para juntar a la banda.
      </p>
      <PayBox
        payment={bundle.deposit}
        next={next}
        title={bundle.deposit.status === "paid" ? "Ya quedó apartada" : "Tu apartado"}
        detail={bundle.court ? `Le cae a ${bundle.court.name}.` : "Le cae al dueño."}
        qrError={query.codigo === "mal"}
      />
      {bundle.deposit.status === "paid" ? (
        <Link className="btn btn-primary w-full md:w-fit" href={`/app/retas/${id}`}>
          Ver cómo va la banda
        </Link>
      ) : null}
      {bundle.reservation.status === "draft" ? (
        <form action={cancelAction}>
          <input type="hidden" name="reservationId" value={id} />
          <button className="btn btn-ghost min-h-12">Mejor no</button>
        </form>
      ) : null}
    </main>
  );
}
