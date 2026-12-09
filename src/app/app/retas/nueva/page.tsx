import { requireRole } from "@/lib/auth/current";
import { defaultDepositCents, paymentMode } from "@/lib/env";
import { snapshot } from "@/lib/service/read";
import { CreateRetaForm } from "./form";

export default async function NuevaRetaPage() {
  const user = await requireRole("captain");
  const data = await snapshot();
  const courts = data.courts.filter((court) => court.active);
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Nueva reta</h1>
      <p className="max-w-xl text-tinta-suave">
        Elige la cancha, anota a cada quien con nombre y celular, y paga el apartado. La hora queda tomada en cuanto cae ese pago.
      </p>
      {courts.length === 0 ? <p>No hay canchas activas todavía.</p> : null}
      <CreateRetaForm
        courts={courts}
        defaultDeposit={defaultDepositCents()}
        defaultMode={paymentMode()}
        clabe={user.clabe}
        phone={user.phone10}
      />
    </main>
  );
}
