"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Emoji } from "@/components/emoji";
import { PaidMark } from "@/components/paid-mark";

export type HomeItem = {
  id: string;
  kind: "mine" | "play";
  past: boolean;
  title: string;
  emoji: string;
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

function CardBusy() {
  return (
    <span className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[1.75rem] bg-papel/85 font-extrabold text-cancha" aria-hidden>
      <span className="size-7 animate-spin rounded-full border-4 border-cancha border-t-transparent" />
      Abriendo…
    </span>
  );
}

export function HomeList({ items }: { items: HomeItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("activas");
  const [pendingId, setPendingId] = useState<string | null>(null);
  function openReta(id: string) {
    setPendingId(id);
    router.push(`/app/retas/${id}`);
  }
  const shown = items.filter((item) => {
    if (tab === "pasadas") return item.past;
    if (tab === "juego") return item.kind === "play" && !item.past;
    return item.kind === "mine" && !item.past;
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 overflow-visible">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`btn h-auto min-h-14 w-full flex-col gap-0 px-1 py-2 text-[11px] leading-none sm:min-h-12 sm:flex-row sm:text-sm ${tab === item.id ? "btn-primary btn-pop" : "btn-sol btn-pop-line"}`}
          >
            <Emoji name={item.emoji} alt="" size={18} />
            <span className="text-center leading-tight">{item.label}</span>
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
              <article
                className="tile relative flex cursor-pointer flex-col gap-3 p-4"
                role="link"
                tabIndex={0}
                aria-label={item.title}
                onClick={() => openReta(item.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openReta(item.id);
                  }
                }}
              >
                <span className="flex items-center gap-3">
                  <Emoji name={item.emoji} alt="" size={48} />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-2xl font-semibold text-tinta">{item.title}</span>
                    <span className="block text-sm text-tinta">{item.court} · {item.when}</span>
                  </span>
                </span>
                {item.kind === "mine" ? (
                  <span className="flex flex-wrap gap-2">
                    {item.players.map((player) => (
                      <span key={player.name} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${player.paid ? "bg-cancha text-papel" : "border-2 border-cancha text-cancha"}`}>
                        {player.paid ? <PaidMark /> : <Emoji name="hourglass" alt="Pendiente" size={18} />}
                        {player.name}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-bold text-tinta">
                      {item.payHref ? <Emoji name="hourglass" alt="" size={22} /> : <PaidMark />}
                      {item.shareLabel}
                    </span>
                    {item.payHref ? (
                      <Link className="btn btn-primary btn-pop" href={item.payHref} onClick={(event) => event.stopPropagation()}>
                        Pagar
                      </Link>
                    ) : null}
                  </span>
                )}
                {pendingId === item.id ? <CardBusy /> : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
