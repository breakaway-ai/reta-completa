import Link from "next/link";
import { signOut } from "@/app/entrar/actions";
import { requireUser } from "@/lib/auth/current";
import { clabeLast4 } from "@/lib/domain/clabe";
import { snapshot } from "@/lib/service/read";
import { refreshClabeStatus } from "@/lib/service/flow";
import { Emoji } from "@/components/emoji";
import { SettingsForm } from "./form";

export default async function SettingsPage() {
  const user = await requireUser();
  const clabe = await refreshClabeStatus(user);
  const data = await snapshot();
  const played = data.reservations.filter((reta) => {
    const past = reta.endsAt < new Date().toISOString() || reta.status === "failed" || reta.status === "cancelled" || reta.status === "confirmed";
    if (!past) return false;
    if (reta.captainId === user.id) return true;
    const ids = data.members.filter((member) => member.teamId === reta.teamId).map((member) => member.playerId);
    return data.players.some((player) => ids.includes(player.id) && ((user.phone10 && player.phone10 === user.phone10) || (user.email && player.email && user.email.toLowerCase() === player.email.toLowerCase())));
  }).length;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <Emoji name="wave" alt="" size={56} />
        <div>
          <h1 className="font-display text-4xl font-semibold text-tinta">Perfil</h1>
          <p className="inline-flex items-center gap-1 font-bold text-tinta">
            <Emoji name="medal" alt="" size={22} /> {played === 1 ? "1 reta jugada" : `${played} retas jugadas`}
          </p>
        </div>
      </div>
      <SettingsForm
        name={user.name}
        email={user.email}
        phone={user.phone10}
        clabeMask={user.clabe ? `···${clabeLast4(user.clabe)}` : null}
        clabeView={clabe.view}
        clabeDetail={clabe.detail}
      />
      <form action={signOut}>
        <button className="btn btn-sol btn-pop-line w-full">Cerrar sesión</button>
      </form>
      <section className="tile flex flex-col items-start gap-3 p-5">
        <Emoji name="stadium" alt="" size={56} />
        <h2 className="font-display text-2xl font-semibold text-tinta">¿Quieres registrar tu cancha?</h2>
        <p className="text-tinta">Demo. Las canchas ya vienen cargadas. Después el dueño podrá subir la suya.</p>
        <Link className="btn btn-primary btn-pop" href="/contacto">Contáctanos</Link>
      </section>
    </main>
  );
}
