import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { STATUS_LABEL, type Data, type Player, type User } from "@/lib/domain/model";
import { snapshot } from "@/lib/service/read";

function matchesPlayer(user: User, player: Player) {
  if (user.phone10 && player.phone10 === user.phone10) return true;
  if (user.email && player.email && user.email.toLowerCase() === player.email.toLowerCase()) return true;
  return false;
}

function playersOf(data: Data, teamId: string) {
  const ids = data.members.filter((member) => member.teamId === teamId).map((member) => member.playerId);
  return data.players.filter((player) => ids.includes(player.id));
}

export default async function AppHome() {
  const user = await requireUser();
  const data = await snapshot();
  const mine = data.reservations
    .filter((item) => item.captainId === user.id)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const playing = data.reservations
    .filter((item) => item.captainId !== user.id && playersOf(data, item.teamId).some((player) => matchesPlayer(user, player)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <main className="flex flex-col gap-8">
      <div>
        <p className="text-sm font-extrabold text-cancha">Hola, {user.name.split(" ")[0]}</p>
        <h1 className="font-display text-4xl font-semibold text-tinta">¿Qué sigue?</h1>
      </div>

      <section className="flex flex-col gap-3" id="mias">
        <h2 className="font-display text-2xl font-semibold text-tinta">Mis retas</h2>
        <p className="text-sm text-tinta">Las que armaste tú. Aquí ves quién ya pagó.</p>
        {mine.length === 0 ? (
          <div className="card flex flex-col gap-3 p-5">
            <p className="font-display text-2xl font-semibold text-tinta">Todavía no armas ninguna</p>
            <Link className="btn btn-primary w-full" href="/app/retas/nueva">Armar una reta</Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.map((reta) => {
              const team = data.teams.find((item) => item.id === reta.teamId);
              const court = data.courts.find((item) => item.id === reta.courtId);
              const players = playersOf(data, reta.teamId);
              return (
                <li key={reta.id}>
                  <Link href={`/app/retas/${reta.id}`} className="card flex min-h-24 flex-col gap-2 p-4">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-display text-2xl font-semibold text-tinta">{team?.name}</span>
                        <span className="text-sm text-tinta">{court?.name} · {formatWhen(reta.startsAt)}</span>
                      </span>
                      <span className="badge shrink-0 bg-cancha text-papel">{STATUS_LABEL[reta.status]}</span>
                    </span>
                    <span className="flex flex-wrap gap-2">
                      {players.map((player) => {
                        const share = data.payments.find((payment) => payment.playerId === player.id && payment.kind === "share" && payment.reservationId === reta.id);
                        const paid = share?.status === "paid" || share?.status === "covered";
                        return (
                          <span key={player.id} className={`rounded-full border px-3 py-1 text-sm font-bold ${paid ? "border-cancha bg-cancha text-papel" : "border-cancha text-cancha"}`}>
                            {paid ? "✓" : "·"} {player.name}
                          </span>
                        );
                      })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" id="juego">
        <h2 className="font-display text-2xl font-semibold text-tinta">Retas donde juego</h2>
        <p className="text-sm text-tinta">Donde alguien te anotó con tu cel o tu correo.</p>
        {playing.length === 0 ? (
          <p className="card p-4 text-tinta">Cuando te anoten, la reta aparece aquí.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {playing.map((reta) => {
              const court = data.courts.find((item) => item.id === reta.courtId);
              const me = playersOf(data, reta.teamId).find((player) => matchesPlayer(user, player));
              const share = data.payments.find((payment) => payment.playerId === me?.id && payment.kind === "share" && payment.reservationId === reta.id);
              const paid = share?.status === "paid" || share?.status === "covered";
              return (
                <li key={reta.id} className="card flex flex-col gap-2 p-4">
                  <p className="font-display text-2xl font-semibold text-tinta">{court?.name}</p>
                  <p className="text-sm text-tinta">{formatWhen(reta.startsAt)} · {formatMXN(court?.hourlyPriceCents ?? reta.totalCents)} la hora</p>
                  <p className="font-bold text-tinta">
                    Tu parte {share ? formatMXN(share.amountCents) : "se calcula al apartar"} · {paid ? "ya pagaste" : "falta tu pago"}
                  </p>
                  {share && !paid ? (
                    <Link className="btn btn-primary w-full" href={`/pagar/${share.id}`}>Pagar mi parte</Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section id="cancha" className="card flex flex-col gap-2 p-5">
        <h2 className="font-display text-2xl font-semibold text-tinta">¿Quieres registrar tu cancha?</h2>
        <p className="text-tinta">
          Esto es un demo. Las canchas ya vienen cargadas. Más adelante el dueño podrá subir la suya, con precio, apartado y horarios.
        </p>
        <Link className="btn btn-sol w-full" href="/contacto">Contáctanos</Link>
      </section>
    </main>
  );
}
