import { requireUser } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { reservationFullyPaid, settlementPending } from "@/lib/domain/apply";
import { type Data, type Player, type User } from "@/lib/domain/model";
import { snapshot } from "@/lib/service/read";
import { HomeList, type HomeItem } from "./home-list";

function matchesPlayer(user: User, player: Player) {
  if (user.phone10 && player.phone10 === user.phone10) return true;
  if (user.email && player.email && user.email.toLowerCase() === player.email.toLowerCase()) return true;
  return false;
}

function playersOf(data: Data, teamId: string) {
  const ids = data.members.filter((member) => member.teamId === teamId).map((member) => member.playerId);
  return data.players.filter((player) => ids.includes(player.id));
}

function courtEmoji(sport: string | undefined, label: string | null | undefined) {
  if (label === "FUT 7" || sport === "futbol") return "soccer";
  if (sport === "tenis") return "tennis";
  if (sport === "basquet") return "basketball";
  return "ping-pong";
}

function isPast(endsAt: string, status: string) {
  return endsAt < new Date().toISOString() || status === "failed" || status === "cancelled";
}

export default async function AppHome() {
  const user = await requireUser();
  const data = await snapshot();
  const items: HomeItem[] = [];
  for (const reta of data.reservations) {
    const court = data.courts.find((item) => item.id === reta.courtId);
    const team = data.teams.find((item) => item.id === reta.teamId);
    const players = playersOf(data, reta.teamId);
    const past = isPast(reta.endsAt, reta.status);
    const fullyPaid = reta.status === "confirmed" && reservationFullyPaid(data, reta.id);
    const settleDue = reta.status === "confirmed" && settlementPending(data, reta.id);
    const pastNote =
      past && (reta.status === "failed" || reta.status === "cancelled")
        ? "No se terminó de pagar y se canceló"
        : null;
    const statusTag = fullyPaid ? "Lista para jugar" : settleDue && !past ? "Falta el cierre" : null;
    if (reta.captainId === user.id) {
      items.push({
        id: reta.id,
        kind: "mine",
        past,
        title: team?.name ?? "Reta",
        emoji: courtEmoji(court?.sport, court?.label),
        court: court?.name ?? "",
        when: formatWhen(reta.startsAt),
        players: players.map((player) => {
          const share = data.payments.find((payment) => payment.reservationId === reta.id && payment.playerId === player.id && payment.kind === "share");
          return { name: player.name, paid: share?.status === "paid" || share?.status === "covered" };
        }),
        shareLabel: null,
        payHref: null,
        statusTag,
        pastNote,
      });
      continue;
    }
    const me = players.find((player) => matchesPlayer(user, player));
    if (!me) continue;
    const share = data.payments.find((payment) => payment.reservationId === reta.id && payment.playerId === me.id && payment.kind === "share");
    const paid = share?.status === "paid" || share?.status === "covered";
    items.push({
      id: reta.id,
      kind: "play",
      past,
      title: court?.name ?? "Reta",
      emoji: courtEmoji(court?.sport, court?.label),
      court: team?.name ?? "",
      when: formatWhen(reta.startsAt),
      players: [],
      shareLabel: share ? `${formatMXN(share.amountCents)} · ${paid ? "Tu parte pagada" : "falta"}` : "Tu parte",
      payHref: share && !paid ? `/pagar/${share.id}` : null,
      statusTag: fullyPaid ? "Pagada" : paid && !past ? "Tu parte lista" : null,
      pastNote,
    });
  }
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold text-tinta">Mis retas</h1>
      <HomeList items={items} />
    </main>
  );
}
