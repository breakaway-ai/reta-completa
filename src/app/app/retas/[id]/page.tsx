import Link from "next/link";
import { Emoji } from "@/components/emoji";
import { PaidMark } from "@/components/paid-mark";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { Countdown, LiveRefresh } from "@/components/live";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import { STATUS_LABEL } from "@/lib/domain/model";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

const PAY: Record<string, string> = {
  paid: "Ya pagó",
  covered: "La pone el capi",
  refund_due: "Hay que devolver",
  sent: "Cobro enviado",
  expired: "Reenvíalo",
  pending: "Falta",
};

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) notFound();
  const bundle = reservationBundle(data, id);
  if (!bundle) notFound();
  const { reservation, team, court, progress, payments } = bundle;
  return (
    <main className="flex flex-col gap-6">
      <LiveRefresh href={`/app/retas/${id}`} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold text-cancha uppercase">{STATUS_LABEL[reservation.status]}</p>
          <h1 className="font-display text-4xl font-semibold">{team?.name}</h1>
          <p className="text-tinta-suave">
            {court?.name} · {formatWhen(reservation.startsAt)} · {formatMXN(reservation.totalCents)}
          </p>
        </div>
        <p className="font-display text-3xl font-semibold">
          {progress.paid}/{progress.total || reservation.playerCount} ya pagaron
        </p>
      </div>
      {reservation.status === "claimed" && reservation.claimExpiresAt ? (
        <section className="card p-5">
          <p className="text-sm font-bold text-tinta-suave">La cancha está tomada</p>
          <Countdown until={reservation.claimExpiresAt} />
        </section>
      ) : null}
      <ul className="flex flex-col gap-2">
        {bundle.players.map((player) => {
          const share = payments.find((payment) => payment.playerId === player.id && payment.kind === "share");
          return (
            <li key={player.id} className="tile flex items-center justify-between gap-3 px-4 py-3">
              <span className="flex items-center gap-2">
                {share?.status === "paid" || share?.status === "covered" ? <PaidMark /> : <Emoji name="hourglass" alt="" size={32} />}
                <span>
                  <span className="block font-bold">{player.name}</span>
                  <span className="text-sm text-tinta">{formatPhone(player.phone10)}</span>
                </span>
              </span>
              <span className="text-right">
                <span className="text-sm font-extrabold text-cancha">{share ? PAY[share.status] : "Sin cobro"}</span>
                {share ? <span className="mt-1 block text-sm font-bold">{formatMXN(share.amountCents)}</span> : null}
                {share && share.status !== "covered" ? (
                  <Link className="text-sm font-bold text-cancha" href={`/pagar/${share.id}`}>
                    Cobrar su parte
                  </Link>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link className="btn btn-ghost" href={`/app/retas/${id}/deposito`}>
          Ver el apartado
        </Link>
        <Link className="btn btn-primary" href={`/app/retas/${id}/resultado`}>
          Cómo quedó
        </Link>
      </div>
    </main>
  );
}
