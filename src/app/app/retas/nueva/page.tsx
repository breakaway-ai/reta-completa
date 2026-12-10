import { requireUser } from "@/lib/auth/current";
import { snapshot } from "@/lib/service/read";
import { CreateRetaForm } from "./form";

export default async function NuevaRetaPage() {
  const user = await requireUser();
  const data = await snapshot();
  const courts = data.courts.filter((court) => court.active);
  const reservations = data.reservations.map((item) => ({
    id: item.id,
    courtId: item.courtId,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
    status: item.status,
  }));
  return (
    <main className="flex flex-col gap-2">
      <p className="text-sm font-extrabold text-cancha">Nueva reta</p>
      <h1 className="font-display text-4xl font-semibold text-tinta">Arma la hora</h1>
      <p className="text-tinta">Toca una cancha. El precio ya viene puesto. Tú nomás eliges la hora y a la banda.</p>
      {courts.length === 0 ? <p className="text-tinta">Todavía no hay canchas cargadas.</p> : null}
      <CreateRetaForm
        courts={courts}
        reservations={reservations}
        clabe={user.clabe}
        phone={user.phone10}
        codiStatus={user.codiStatus}
        ownerByCourtId={Object.fromEntries(
          courts.map((court) => [
            court.id,
            data.users.find((item) => item.id === court.ownerId)?.name ?? "el dueño",
          ]),
        )}
      />
    </main>
  );
}
