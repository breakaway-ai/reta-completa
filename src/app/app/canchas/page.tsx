import Link from "next/link";
import { requireRole } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { SPORT_LABEL } from "@/lib/domain/model";
import { snapshot } from "@/lib/service/read";

export default async function CanchasPage() {
  const user = await requireRole("owner");
  const data = await snapshot();
  const courts = data.courts.filter((court) => court.ownerId === user.id);
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Tus canchas</h1>
      <ul className="grid gap-3 sm:grid-cols-2">
        {courts.map((court) => {
          const open = data.reservations.filter((item) => item.courtId === court.id && (item.status === "claimed" || item.status === "confirmed")).length;
          return (
            <li key={court.id}>
              <Link href={`/app/canchas/${court.id}`} className="card block p-4">
                <span className="text-xs font-extrabold text-cancha uppercase">{SPORT_LABEL[court.sport]}</span>
                <span className="mt-1 block font-display text-2xl font-semibold">{court.name}</span>
                <span className="text-sm text-tinta-suave">
                  {formatMXN(court.hourlyPriceCents)} / hora · {open} en juego
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {courts.length === 0 ? <p className="text-tinta-suave">Registra la primera cancha para empezar a recibir apartados.</p> : null}
    </main>
  );
}
