import Link from "next/link";
import { Emoji } from "@/components/emoji";
import { PaidMark } from "@/components/paid-mark";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { LiveRefresh } from "@/components/live";
import { LostReservation, TakenCourt } from "@/components/taken-court";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { formatPhone } from "@/lib/domain/phone";
import { STATUS_LABEL } from "@/lib/domain/model";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

function PlayerFace({
  paid,
  name,
  phone,
  amount,
  label,
}: {
  paid: boolean;
  name: string;
  phone: string | null;
  amount: number | null | undefined;
  label: string;
}) {
  const unpaid = label === "No pagó";
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {paid ? <PaidMark /> : <Emoji name="hourglass" alt="" size={32} />}
        <span className="min-w-0">
          <span className="block font-bold">{name}</span>
          {phone ? <span className="block text-sm text-tinta">{formatPhone(phone)}</span> : null}
          {typeof amount === "number" ? <span className="block text-sm font-bold text-tinta">{formatMXN(amount)}</span> : null}
        </span>
      </span>
      <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-extrabold text-tinta ${paid ? "bg-[#E7F6EA]" : unpaid ? "border-2 border-cancha bg-papel" : "bg-[#FFF6CC]"}`}>
        {label}
      </span>
    </>
  );
}

function payLabel(paid: boolean, lost: boolean): string {
  if (paid) return "Ya pagado";
  if (lost) return "No pagó";
  return "Pendiente";
}

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  await prepareReservation(id);
  const data = await snapshot();
  if (!canSeeReservation(user, data, id)) notFound();
  const bundle = reservationBundle(data, id);
  if (!bundle) notFound();
  const { reservation, team, court, captain, payments, deposit } = bundle;
  const lost =
    reservation.status === "failed" ||
    (reservation.status === "claimed" && !!reservation.claimExpiresAt && reservation.claimExpiresAt <= new Date().toISOString());
  const depositPaid = deposit?.status === "paid";
  const captainInRoster = !!captain && bundle.players.some((player) => player.phone10 === captain.phone10);
  const captainExtra = !!captain && !captainInRoster;
  const playerPaid = (player: (typeof bundle.players)[number]) => {
    const share = payments.find((payment) => payment.playerId === player.id && payment.kind === "share");
    const isCaptain = !!captain && player.phone10 === captain.phone10;
    if (isCaptain) return depositPaid || share?.status === "paid" || share?.status === "covered";
    return share?.status === "paid" || share?.status === "covered";
  };
  const paidPeople = (captainExtra && depositPaid ? 1 : 0) + bundle.players.filter(playerPaid).length;
  const people = bundle.players.length + (captainExtra ? 1 : 0);
  return (
    <main className="flex flex-col gap-6">
      <LiveRefresh href={`/app/retas/${id}`} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold text-cancha uppercase">{lost ? "Perdiste tu reserva" : STATUS_LABEL[reservation.status]}</p>
          <h1 className="font-display text-4xl font-semibold">{team?.name}</h1>
          <p className="text-tinta-suave">
            {court?.name} · {formatWhen(reservation.startsAt)} · {formatMXN(reservation.totalCents)}
          </p>
        </div>
        <p className="font-display text-3xl font-semibold">
          {paidPeople}/{people} ya pagaron
        </p>
      </div>
      {lost ? <LostReservation /> : null}
      {!lost && reservation.status === "claimed" && reservation.claimExpiresAt ? <TakenCourt until={reservation.claimExpiresAt} /> : null}
      <ul className="flex flex-col gap-2">
        {captain && !captainInRoster ? (
          <li>
            <div className="tile flex items-center justify-between gap-3 px-4 py-3">
              <PlayerFace
                paid={depositPaid}
                name={captain.name}
                phone={captain.phone10}
                amount={deposit?.amountCents ?? reservation.depositCents}
                label={payLabel(depositPaid, lost)}
              />
            </div>
          </li>
        ) : null}
        {bundle.players.map((player) => {
          const share = payments.find((payment) => payment.playerId === player.id && payment.kind === "share");
          const isCaptain = !!captain && player.phone10 === captain.phone10;
          const paid = playerPaid(player);
          const href = share && share.status !== "covered" && !isCaptain ? `/pagar/${share.id}` : null;
          const card = (
            <PlayerFace
              paid={paid}
              name={player.name}
              phone={player.phone10}
              amount={isCaptain ? (deposit?.amountCents ?? reservation.depositCents) : share?.amountCents}
              label={payLabel(paid, lost)}
            />
          );
          return (
            <li key={player.id}>
              {href ? (
                <Link href={href} className="tile flex items-center justify-between gap-3 px-4 py-3">
                  {card}
                </Link>
              ) : (
                <div className="tile flex items-center justify-between gap-3 px-4 py-3">{card}</div>
              )}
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
