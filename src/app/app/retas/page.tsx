import Link from "next/link";
import { requireRole } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { STATUS_LABEL } from "@/lib/domain/model";
import { snapshot } from "@/lib/service/read";

export default async function RetasPage() {
  const user = await requireRole("captain");
  const data = await snapshot();
  const retas = data.reservations
    .filter((item) => item.captainId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <main className="flex flex-col gap-5">
      <h1 className="font-display text-4xl font-semibold">Tus retas</h1>
      {retas.length === 0 ? (
        <p className="text-tinta-suave">Todavía no armas ninguna. Cuando elijas cancha y equipo, aparece aquí.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {retas.map((reta) => {
            const team = data.teams.find((item) => item.id === reta.teamId);
            const court = data.courts.find((item) => item.id === reta.courtId);
            return (
              <li key={reta.id}>
                <Link href={`/app/retas/${reta.id}`} className="card flex items-center justify-between gap-3 p-4">
                  <span>
                    <span className="block font-display text-2xl font-semibold">{team?.name}</span>
                    <span className="text-sm text-tinta-suave">
                      {court?.name} · {formatWhen(reta.startsAt)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="badge bg-menta text-cancha-deep">{STATUS_LABEL[reta.status]}</span>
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
