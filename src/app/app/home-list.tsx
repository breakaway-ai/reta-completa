"use client";

import Link from "next/link";
import { useState } from "react";
import { Emoji } from "@/components/emoji";

export type HomeItem = {
  id: string;
  kind: "mine" | "play";
  past: boolean;
  title: string;
  court: string;
  when: string;
  players: { name: string; paid: boolean }[];
  shareLabel: string | null;
  payHref: string | null;
};

const tabs = [
  { id: "activas", label: "Activas", emoji: "trophy" },
  { id: "juego", label: "Donde juego", emoji: "people" },
  { id: "pasadas", label: "Pasadas", emoji: "hourglass" },
] as const;

export function HomeList({ items }: { items: HomeItem[] }) {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("activas");
  const shown = items.filter((item) => {
    if (tab === "pasadas") return item.past;
    if (tab === "juego") return item.kind === "play" && !item.past;
    return item.kind === "mine" && !item.past;
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 overflow-x-hidden">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`btn min-h-12 flex-1 px-2 text-sm ${tab === item.id ? "btn-primary btn-pop" : "btn-sol btn-pop-line"}`}
          >
            <Emoji name={item.emoji} alt="" size={22} />
            {item.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="tile flex flex-col items-center gap-2 px-5 py-8 text-center">
          <Emoji name={tab === "pasadas" ? "hourglass" : "party"} alt="" size={64} />
          <p className="font-display text-2xl font-semibold text-tinta">Nada por aquí</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-2">
          {shown.map((item) => (
            <li key={item.id}>
              <article className="tile flex flex-col gap-3 p-4">
                <Link href={item.kind === "mine" ? `/app/retas/${item.id}` : item.payHref ?? `/app/retas/${item.id}`} className="flex items-center gap-3">
                  <Emoji name="soccer" alt="" size={48} />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-2xl font-semibold text-tinta">{item.title}</span>
                    <span className="block text-sm text-tinta">{item.court} · {item.when}</span>
                  </span>
                </Link>
                {item.kind === "mine" ? (
                  <span className="flex flex-wrap gap-2">
                    {item.players.map((player) => (
                      <span key={player.name} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${player.paid ? "bg-cancha text-papel" : "border-2 border-cancha text-cancha"}`}>
                        <Emoji name={player.paid ? "check" : "hourglass"} alt={player.paid ? "Pagó" : "Pendiente"} size={18} />
                        {player.name}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-bold text-tinta">
                      <Emoji name={item.payHref ? "hourglass" : "check"} alt="" size={22} />
                      {item.shareLabel}
                    </span>
                    {item.payHref ? <Link className="btn btn-primary btn-pop" href={item.payHref}>Pagar</Link> : null}
                  </span>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
