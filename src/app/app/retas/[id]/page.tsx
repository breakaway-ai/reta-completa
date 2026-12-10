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
import { claimClockApplies, expiresForClaimWindow, reservationFullyPaid, settlementPending } from "@/lib/domain/apply";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";
import { sendChargeAction } from "@/app/app/actions";
import { SendChargeButton } from "@/components/send-charge-button";

function PlayerFace({
  paid,
  name,
  phone,
  amount,
  label,
  detail = false,
}: {
  paid: boolean;
  name: string;
  phone: string | null;
  amount: number | null | undefined;
  label: string;
  detail?: boolean;
}) {
  const unpaid = label === "No pagó";
  return (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {paid ? <PaidMark /> : <Emoji name="hourglass" alt="" size={32} />}
        <span className="min-w-0">
          <span className="block font-bold">{name}</span>
          {phone ? <span className="block text-sm text-tinta">{formatPhone(phone)}</span> : null}
          {typeof amount === "number" ? <span className="block text-sm font-bold text-tinta">{formatMXN(amount)}</span> : null}
        </span>
      </span>
      {label ? (
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded-full px-3 py-1 text-sm font-extrabold text-tinta ${paid ? "bg-[#E7F6EA]" : unpaid ? "border-2 border-cancha bg-papel" : "bg-[#FFF6CC]"}`}>
            {label}
          </span>
          {detail ? <span className="text-xs font-extrabold text-cancha">Ver detalle</span> : null}
        </span>
      ) : null}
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
  const { reservation, team, court, captain, payments, deposit, payout } = bundle;
  const now = new Date().toISOString();
  const settleDue = settlementPending(data, id);
  const allPaid = reservationFullyPaid(data, id);
  const lost =
    reservation.status === "failed" ||
    reservation.status === "cancelled" ||
    expiresForClaimWindow(data, reservation, now);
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
  const statusLine = lost
    ? "Perdiste tu reserva"
    : allPaid
      ? "Lista para jugar"
      : settleDue
        ? "Cierra con el dueño"
        : STATUS_LABEL[reservation.status];
  const showClock = !lost && claimClockApplies(data, reservation) && reservation.claimExpiresAt;
  return (
    <main className="flex flex-col gap-6">
      <LiveRefresh href={`/app/retas/${id}`} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-cancha uppercase">{statusLine}</p>
            <h1 className="font-display text-4xl font-semibold">{team?.name}</h1>
            <p className="text-tinta-suave">
              {court?.name} · {formatWhen(reservation.startsAt)} · {formatMXN(reservation.totalCents)}
            </p>
          </div>
          {!allPaid && !lost ? (
            <p className="font-display text-3xl font-semibold">
              {paidPeople}/{people} ya pagaron
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-ghost" href={`/app/retas/${id}/deposito`}>
            Ver el apartado
          </Link>
          <Link className="btn btn-primary" href={`/app/retas/${id}/resultado`}>
            Cómo quedó
          </Link>
        </div>
      </div>
      {lost ? <LostReservation detail={settleDue ? "Se acabó la hora y no cerraste con el dueño. La cancha quedó libre." : undefined} /> : null}
      {allPaid ? (
        <section className="tile flex flex-col items-center gap-2 px-5 py-8 text-center">
          <Emoji name="party" alt="" size={80} />
          <h2 className="font-display text-3xl font-semibold text-tinta">¡Ya pagaron todos!</h2>
          <p className="font-bold text-tinta">Prepárense para el juego.</p>
        </section>
      ) : null}
      {showClock ? <TakenCourt until={reservation.claimExpiresAt!} /> : null}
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
          const sent = !!share && (share.status === "sent" || !!share.peyTransactionId || !!share.peyQrId);
          const canSend = !!share && !paid && !lost && !isCaptain && !sent;
          const label = canSend ? "Enviar cobro" : payLabel(paid, lost);
          const href = share && !canSend && share.status !== "covered" && !isCaptain ? `/pagar/${share.id}` : null;
          const face = (
            <PlayerFace
              paid={paid}
              name={player.name}
              phone={player.phone10}
              amount={isCaptain ? (deposit?.amountCents ?? reservation.depositCents) : share?.amountCents}
              label={label}
              detail={label === "Pendiente" && !!href}
            />
          );
          return (
            <li key={player.id}>
              {canSend && share ? (
                <div className="tile flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/pagar/${share.id}`} className="min-w-0 flex-1">
                    <PlayerFace paid={false} name={player.name} phone={player.phone10} amount={share.amountCents} label="" />
                  </Link>
                  <form action={sendChargeAction}>
                    <input type="hidden" name="paymentId" value={share.id} />
                    <input type="hidden" name="next" value={`/app/retas/${id}`} />
                    <SendChargeButton />
                  </form>
                </div>
              ) : href ? (
                <Link href={href} className="tile flex items-center justify-between gap-3 px-4 py-3">
                  {face}
                </Link>
              ) : (
                <div className="tile flex items-center justify-between gap-3 px-4 py-3">{face}</div>
              )}
            </li>
          );
        })}
      </ul>
      {settleDue && !lost && payout ? (
        <p className="text-center text-sm font-bold text-tinta">
          Falta tu cierre con el dueño ({formatMXN(payout.amountCents)}). Entra a{" "}
          <Link href={`/app/retas/${id}/resultado`} className="text-cancha underline">
            Cómo quedó
          </Link>{" "}
          para pagar.
        </p>
      ) : null}
    </main>
  );
}