"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function LostReservation({ detail }: { detail?: string }) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-3xl font-semibold text-tinta">Perdiste tu reserva</h2>
      <p className="mt-2 text-tinta">{detail ?? "Se acabó la hora y no pagaron todos. La cancha quedó libre."}</p>
    </section>
  );
}

/** Shows the hold clock, and switches to the lost copy the moment it hits zero. */
export function TakenCourt({ until }: { until: string }) {
  const router = useRouter();
  const refreshed = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = new Date(until).getTime() - now;
  useEffect(() => {
    if (left > 0 || refreshed.current) return;
    refreshed.current = true;
    router.refresh();
  }, [left, router]);
  if (left <= 0) return <LostReservation />;
  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  const label = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return (
    <section className="card p-5">
      <p className="text-sm font-bold text-tinta-suave">La cancha está tomada</p>
      <p className="font-display text-5xl font-semibold tabular-nums text-cancha-deep">{label}</p>
    </section>
  );
}
