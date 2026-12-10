import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { reservationFullyPaid, settlementPending } from "@/lib/domain/apply";
import { STATUS_LABEL } from "@/lib/domain/model";
import { snapshot } from "@/lib/service/read";

export default async function RetasPage() {
  const user = await requireUser();
  const data = await snapshot();
  const retas = data.reservations
    .filter((item) => item.captainId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Tus retas</h1>
      {retas.length === 0 ? (
        <div className="card flex flex-col gap-3 p-5">
          <p className="font-display text-2xl font-semibold">Nada por aquí</p>
          <p className="text-tinta-suave">Arma la primera. Eliges cancha, anotas a la banda y apartas la hora.</p>
          <Link className="btn btn-primary w-full md:w-fit" href="/app/retas/nueva">
            Armar reta
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {retas.map((reta) => {
            const team = data.teams.find((item) => item.id === reta.teamId);
            const court = data.courts.find((item) => item.id === reta.courtId);
            const fullyPaid = reta.status === "confirmed" && reservationFullyPaid(data, reta.id);
            const settleDue = reta.status === "confirmed" && settlementPending(data, reta.id);
            const badge = fullyPaid ? "Lista para jugar" : settleDue ? "Falta el cierre" : STATUS_LABEL[reta.status];
            return (
              <li key={reta.id}>
                <Link href={`/app/retas/${reta.id}`} className="card flex min-h-20 items-center justify-between gap-3 p-4">
                  <span className="min-w-0">
                    <span className="block truncate font-display text-2xl font-semibold">{team?.name}</span>
                    <span className="block text-sm text-tinta-suave">
                      {court?.name} · {formatWhen(reta.startsAt)}
                    </span>
                    {reta.status === "failed" || reta.status === "cancelled" ? (
                      <span className="mt-1 block text-sm font-bold text-cancha">No se terminó de pagar y se canceló</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="badge bg-cancha text-papel">{badge}</span>
                    <span className="mt-1 block text-sm font-bold">{formatMXN(reta.totalCents)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
