"use client";

import { useActionState, useMemo, useState } from "react";
import { createRetaAction, type FormState } from "@/app/app/actions";
import { formatMXN } from "@/lib/domain/money";
import { SPORT_LABEL, type Court } from "@/lib/domain/model";
import { upcomingSlots, type TimeSlot } from "@/lib/domain/slots";
import type { Reservation } from "@/lib/domain/model";

const empty: FormState = {};

function sportIcon(sport: Court["sport"]) {
  if (sport === "futbol") return "⚽";
  if (sport === "tenis") return "🎾";
  if (sport === "basquet") return "🏀";
  return "🏓";
}

export function CreateRetaForm({
  courts,
  reservations,
  clabe,
  phone,
}: {
  courts: Court[];
  reservations: Pick<Reservation, "id" | "courtId" | "startsAt" | "endsAt" | "status">[];
  clabe: string | null;
  phone: string | null;
}) {
  const [state, action, pending] = useActionState(createRetaAction, empty);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [courtId, setCourtId] = useState("");
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [count, setCount] = useState(3);
  const court = courts.find((item) => item.id === courtId);
  const slots = useMemo(
    () => (court ? upcomingSlots(court, reservations) : []),
    [court, reservations],
  );
  const days = useMemo(() => {
    const groups = new Map<string, TimeSlot[]>();
    for (const item of slots) {
      const day = item.label.split(",")[0] ?? item.label;
      groups.set(day, [...(groups.get(day) ?? []), item]);
    }
    return [...groups.entries()];
  }, [slots]);
  const rows = useMemo(() => Array.from({ length: count }, (_, index) => index), [count]);

  return (
    <form action={action} className="mt-4 flex flex-col gap-5 pb-6">
      <div className="flex gap-2" aria-hidden>
        {[1, 2, 3].map((item) => (
          <span key={item} className={`h-2 flex-1 rounded-full ${step >= item ? "bg-cancha" : "bg-line"}`} />
        ))}
      </div>

      {step === 1 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-3xl font-semibold text-tinta">¿Dónde juegan?</h2>
          <div className="grid grid-cols-1 gap-3">
            {courts.map((item) => (
              <button
                key={item.id}
                type="button"
                className="card flex min-h-20 items-center gap-3 p-4 text-left"
                onClick={() => {
                  setCourtId(item.id);
                  setSlot(null);
                  setStep(2);
                }}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-cancha text-2xl text-papel" aria-hidden>
                  {sportIcon(item.sport)}
                </span>
                <span className="min-w-0">
                  <span className="text-xs font-extrabold tracking-wide text-cancha uppercase">{SPORT_LABEL[item.sport]}</span>
                  <span className="block font-display text-2xl font-semibold text-tinta">{item.name}</span>
                  <span className="text-sm text-tinta">
                    {item.venue} · {formatMXN(item.hourlyPriceCents)} la hora
                    {item.depositCents ? ` · apartas ${formatMXN(item.depositCents)}` : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {step === 2 && court ? (
        <section className="flex flex-col gap-3">
          <button type="button" className="btn btn-ghost w-fit px-0" onClick={() => setStep(1)}>
            ← Otra cancha
          </button>
          <h2 className="font-display text-3xl font-semibold text-tinta">¿A qué hora?</h2>
          <p className="text-tinta">{court.name} · {formatMXN(court.hourlyPriceCents)} la hora</p>
          {days.length === 0 ? <p className="text-tinta">No quedan horarios libres en los próximos 7 días.</p> : null}
          {days.map(([day, items]) => (
            <div key={day} className="flex flex-col gap-2">
              <h3 className="text-sm font-extrabold text-cancha">{day}</h3>
              <div className="flex flex-wrap gap-2">
                {items.map((item) => (
                  <button
                    key={item.startsAt}
                    type="button"
                    className="btn btn-sol min-h-12"
                    onClick={() => {
                      setSlot(item);
                      setStep(3);
                    }}
                  >
                    {item.label.split(",").slice(1).join(",").trim() || item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {step === 3 && court && slot ? (
        <section className="flex flex-col gap-4">
          <button type="button" className="btn btn-ghost w-fit px-0" onClick={() => setStep(2)}>
            ← Otro horario
          </button>
          <h2 className="font-display text-3xl font-semibold text-tinta">¿Quién va?</h2>
          <p className="text-tinta">
            {court.name} · {slot.label}. La hora cuesta {formatMXN(court.hourlyPriceCents)}. Cada quien ve su parte, no un total que tú inventes.
          </p>
          <input type="hidden" name="courtId" value={court.id} />
          <input type="hidden" name="startsAt" value={toLocalInput(slot.startsAt)} />
          <label className="text-sm font-bold text-tinta">
            Nombre del equipo
            <input className="field mt-1 font-normal" name="teamName" required placeholder="Halcones" />
          </label>
          {phone ? null : (
            <label className="text-sm font-bold text-tinta">
              Tu cel, 10 dígitos
              <input className="field mt-1 font-normal" name="captainPhone" required inputMode="numeric" autoComplete="tel" placeholder="5512345678" />
            </label>
          )}
          <label className="text-sm font-bold text-tinta">
            Tu CLABE, ahí caen las partes
            <input className="field mt-1 font-normal" name="clabe" required inputMode="numeric" defaultValue={clabe ?? ""} autoComplete="off" />
          </label>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl font-semibold text-tinta">La banda</h3>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-sol size-12 px-0" aria-label="Quitar jugador" onClick={() => setCount((value) => Math.max(1, value - 1))}>−</button>
              <span className="min-w-6 text-center font-bold">{count}</span>
              <button type="button" className="btn btn-sol size-12 px-0" aria-label="Sumar jugador" onClick={() => setCount((value) => Math.min(22, value + 1))}>+</button>
            </div>
          </div>
          {rows.map((index) => (
            <div key={index} className="card flex flex-col gap-2 p-3">
              <input className="field" name="playerName" required placeholder={`Nombre ${index + 1}`} autoComplete="name" />
              <input className="field" name="playerPhone" required inputMode="numeric" placeholder="Celular de 10 dígitos" autoComplete="tel" />
              <input className="field" name="playerEmail" type="email" placeholder="Correo, si ya tiene cuenta (opcional)" autoComplete="email" />
            </div>
          ))}
          {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{state.error}</p> : null}
          <button className="btn btn-primary btn-lg w-full" disabled={pending}>
            {pending ? "Apartando…" : `Apartar con ${formatMXN(court.depositCents ?? 0)}`}
          </button>
        </section>
      ) : null}
    </form>
  );
}

function toLocalInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour").padStart(2, "0")}:${get("minute").padStart(2, "0")}`;
}
