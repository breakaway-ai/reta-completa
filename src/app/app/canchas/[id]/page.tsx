import { notFound } from "next/navigation";
import { payoutAction } from "@/app/app/actions";
import { requireRole } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { STATUS_LABEL } from "@/lib/domain/model";
import { reservationBundle, snapshot } from "@/lib/service/read";

const PAY: Record<string, string> = {
  paid: "Pagado",
  covered: "La cubre el capitán",
  refund_due: "Por reembolsar",
  sent: "Enviado",
  expired: "Vencido",
  pending: "Pendiente",
};

export default async function CourtDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("owner");
  const data = await snapshot();
  const court = data.courts.find((item) => item.id === id && item.ownerId === user.id);
  if (!court) notFound();
  const retas = data.reservations
    .filter((item) => item.courtId === court.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl font-semibold">{court.name}</h1>
        <p className="text-tinta-suave">
          CLABE {court.clabe} · {court.codiStatus === "active" ? "lista para cobrar" : "cuenta en activación"}
        </p>
      </div>
      {retas.length === 0 ? <p className="text-tinta-suave">Todavía no hay retas en esta cancha.</p> : null}
      {retas.map((reta) => {
        const bundle = reservationBundle(data, reta.id);
        if (!bundle) return null;
        return (
          <article key={reta.id} className="card flex flex-col gap-3 p-5">
            <header className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold">{bundle.team?.name}</h2>
                <p className="text-sm text-tinta-suave">
                  {formatWhen(reta.startsAt)} · {bundle.captain?.name}
                </p>
              </div>
              <span className="badge bg-menta text-cancha-deep">{STATUS_LABEL[reta.status]}</span>
            </header>
            <p className="text-sm">
              Apartado {bundle.deposit ? `${formatMXN(bundle.deposit.amountCents)} · ${PAY[bundle.deposit.status]}` : "sin apartado"}
              {bundle.deposit?.payerClabe ? ` · quien pagó ${bundle.deposit.payerClabe}` : ""}
            </p>
            <ul className="text-sm">
              {bundle.payments
                .filter((payment) => payment.kind === "share")
                .map((payment) => {
                  const player = bundle.players.find((item) => item.id === payment.playerId);
                  return (
                    <li key={payment.id}>
                      {player?.name ?? "Jugador"} · {formatMXN(payment.amountCents)} · {PAY[payment.status]}
                      {payment.payerClabe ? ` · CLABE ${payment.payerClabe}` : ""}
                    </li>
                  );
                })}
            </ul>
            {bundle.payout ? (
              <p className="text-sm font-semibold">
                Pago del capitán al dueño: {formatMXN(bundle.payout.amountCents)} · referencia «{bundle.payout.reference}» ·{" "}
                {bundle.payout.status === "pending" ? "pendiente" : bundle.payout.status === "paid" ? "registrado" : "no hace falta"}
              </p>
            ) : null}
            {bundle.payout?.status === "pending" ? (
              <form action={payoutAction}>
                <input type="hidden" name="reservationId" value={reta.id} />
                <input type="hidden" name="next" value={`/app/canchas/${court.id}`} />
                <button className="btn btn-primary">Marcar pago recibido</button>
              </form>
            ) : null}
            {bundle.penalty ? (
              <p className="text-sm font-semibold text-arcilla">
                Pena retenida: {formatMXN(bundle.penalty.amountCents)}. La hora quedó libre.
              </p>
            ) : null}
          </article>
        );
      })}
    </main>
  );
}
