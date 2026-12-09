import { requireRole } from "@/lib/auth/current";
import { formatPhone } from "@/lib/domain/phone";
import { snapshot } from "@/lib/service/read";

export default async function EquiposPage() {
  const user = await requireRole("captain");
  const data = await snapshot();
  const teams = data.teams.filter((team) => team.captainId === user.id);
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Equipos</h1>
      <ul className="flex flex-col gap-3">
        {teams.map((team) => {
          const ids = data.members.filter((member) => member.teamId === team.id).map((member) => member.playerId);
          const players = data.players.filter((player) => ids.includes(player.id));
          return (
            <li key={team.id} className="card p-4">
              <h2 className="font-display text-2xl font-semibold">{team.name}</h2>
              <ul className="mt-2 text-sm text-tinta-suave">
                {players.map((player) => (
                  <li key={player.id}>
                    {player.name} · {formatPhone(player.phone10)}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {teams.length === 0 ? <p className="text-tinta-suave">Los equipos se crean al armar una reta.</p> : null}
    </main>
  );
}
