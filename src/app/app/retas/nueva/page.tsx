import { requireRole } from "@/lib/auth/current";
import { defaultDepositCents, paymentMode } from "@/lib/env";
import { snapshot } from "@/lib/service/read";
import { CreateRetaForm } from "./form";

export default async function NuevaRetaPage() {
  const user = await requireRole("captain");
  const data = await snapshot();
  const courts = data.courts.filter((court) => court.active);
  return (
    <main className="flex flex-col gap-2">
      <p className="text-sm font-extrabold tracking-wide text-cancha uppercase">Paso a paso</p>
      <h1 className="font-display text-4xl font-semibold">Arma la reta</h1>
      <p className="text-tinta-suave">Elige cancha, anota a la banda y aparta la hora. En cuanto cae el apartado, la hora es de ustedes.</p>
      {courts.length === 0 ? <p>Todavía no hay canchas. Pídele al dueño que registre una.</p> : null}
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
