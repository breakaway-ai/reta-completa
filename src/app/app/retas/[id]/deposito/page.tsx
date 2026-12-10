import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";
import { cancelAction } from "@/app/app/actions";
import { DepositThanks } from "./thanks";

export default async function DepositPage({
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
  if (!bundle?.deposit) notFound();
  const next = `/app/retas/${id}/deposito`;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 text-center">
      <LiveRefresh href={next} />
      <p className="text-sm font-extrabold text-cancha uppercase">Apartado</p>
      <h1 className="font-display text-4xl font-semibold">Aparta la hora</h1>
      <p className="text-tinta-suave">
        En cuanto caiga este pago, {bundle.team?.name} tiene una hora para juntar a la banda.
      </p>
      {bundle.deposit.status === "paid" ? (
        <DepositThanks href={`/app/retas/${id}`} />
      ) : (
        <PayBox
          payment={bundle.deposit}
          next={next}
          title="Tu apartado"
          detail={bundle.court ? `Le cae a ${bundle.court.name}.` : "Le cae al dueño."}
          qrError={query.codigo === "mal"}
          notice={query.aviso}
          centered
        />
      )}
      {bundle.deposit.status === "paid" ? (
        <Link className="btn btn-primary btn-pop mx-auto w-full max-w-sm" href={`/app/retas/${id}`}>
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
