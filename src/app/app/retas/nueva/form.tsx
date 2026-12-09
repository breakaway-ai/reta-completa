"use client";

import { useActionState, useMemo, useState } from "react";
import { createRetaAction, type FormState } from "@/app/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { Emoji } from "@/components/emoji";
import { clabeLast4 } from "@/lib/domain/clabe";
import { formatMXN } from "@/lib/domain/money";
import { SPORT_LABEL, type Court } from "@/lib/domain/model";
import { cdmxDayKey, nextDayKeys, upcomingSlots, type TimeSlot } from "@/lib/domain/slots";
import type { Reservation } from "@/lib/domain/model";

const empty: FormState = {};

function sportEmoji(sport: Court["sport"]) {
  if (sport === "futbol") return "soccer";
  if (sport === "tenis") return "tennis";
  if (sport === "basquet") return "basketball";
  return "ping-pong";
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
  const [state, action] = useActionState(createRetaAction, empty);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [courtId, setCourtId] = useState("");
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [count, setCount] = useState(3);
  const court = courts.find((item) => item.id === courtId);
  const slots = useMemo(
    () => (court ? upcomingSlots(court, reservations) : []),
    [court, reservations],
  );
  const dayKeys = useMemo(() => nextDayKeys(), []);
  const days = useMemo(() => {
    const groups = new Map<string, TimeSlot[]>();
    for (const item of slots) {
      const key = cdmxDayKey(item.startsAt);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return dayKeys.map((key) => ({ key, slots: groups.get(key) ?? [] }));
  }, [dayKeys, slots]);
  const chosenDay = days.find((day) => day.key === dayKey) ?? null;
  const rows = useMemo(() => Array.from({ length: count }, (_, index) => index), [count]);

  return (
    <form action={action} className="mt-4 flex flex-col gap-5 pb-6">
      <ol className="flex items-center gap-2" aria-label="Pasos">
        {[
          ["stadium", "Cancha"],
          ["alarm", "Hora"],
          ["people", "Banda"],
        ].map(([icon, label], index) => (
          <li key={label} className={`flex flex-1 flex-col items-center gap-1 rounded-full py-2 ${step === index + 1 ? "bg-cancha text-papel" : "bg-arcilla-soft text-tinta"}`}>
            <Emoji name={icon} alt="" size={28} />
            <span className="text-xs font-extrabold">{label}</span>
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-3xl font-semibold text-tinta">¿Dónde juegan?</h2>
          <div className="grid grid-cols-1 gap-3">
            {courts.map((item) => (
              <button
                key={item.id}
                type="button"
                className="tile flex min-h-24 items-center gap-3 p-4 text-left"
                onClick={() => {
                  setCourtId(item.id);
                  setDayKey(null);
                  setSlot(null);
                  setStep(2);
                }}
              >
                <Emoji name={sportEmoji(item.sport)} alt="" size={56} />
                <span className="min-w-0">
                  <span className="text-xs font-extrabold tracking-wide text-cancha uppercase">{item.label ?? SPORT_LABEL[item.sport]}</span>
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

      {step === 2 && court && !chosenDay ? (
        <section className="flex flex-col gap-3 overflow-visible">
          <button type="button" className="btn btn-ghost w-fit px-0" onClick={() => setStep(1)}>
            ← Otra cancha
          </button>
          <h2 className="font-display text-3xl font-semibold text-tinta">¿Qué día?</h2>
          <p className="text-tinta">{court.name} · {formatMXN(court.hourlyPriceCents)} la hora</p>
          {days.every((day) => day.slots.length === 0) ? <p className="text-tinta">No quedan horarios libres en los próximos 7 días.</p> : null}
          <div className="flex flex-col gap-3 overflow-visible">
            {days.map((day) => {
              const free = day.slots.length;
              return (
                <button
                  key={day.key}
                  type="button"
                  data-day={day.key}
                  disabled={free === 0}
                  className="btn btn-sol btn-pop-line h-auto min-h-20 w-full justify-start gap-3 px-4 py-3 text-left"
                  onClick={() => setDayKey(day.key)}
                >
                  <Emoji name="calendar" alt="" size={48} />
                  <span className="min-w-0">
                    <span className="block font-display text-2xl font-semibold">{dayTitle(day.key, dayKeys[0] ?? "", dayKeys[1] ?? "")}</span>
                    <span className="text-sm font-bold">{freeLabel(free)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {step === 2 && court && chosenDay ? (
        <section className="flex flex-col gap-3 overflow-visible">
          <button type="button" className="btn btn-ghost w-fit px-0" onClick={() => setDayKey(null)}>
            ← Otro día
          </button>
          <h2 className="font-display text-3xl font-semibold text-tinta">¿A qué hora?</h2>
          <p className="text-tinta">
            {court.name} · {dayTitle(chosenDay.key, dayKeys[0] ?? "", dayKeys[1] ?? "")}
          </p>
          {chosenDay.slots.length === 0 ? <p className="text-tinta">Ese día ya no tiene horas libres.</p> : null}
          <div className="grid grid-cols-2 gap-3 overflow-visible min-[900px]:grid-cols-3">
            {chosenDay.slots.map((item) => (
              <button
                key={item.startsAt}
                type="button"
                data-hour={item.startsAt}
                className="btn btn-sol btn-pop-line min-h-16 w-full text-lg"
                onClick={() => {
                  setSlot(item);
                  setStep(3);
                }}
              >
                {hourLabel(item.startsAt)}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {step === 3 && court && slot ? (
        <section className="flex flex-col gap-4">
          <button type="button" className="btn btn-ghost w-fit px-0" onClick={() => setStep(2)}>
            ← Otro horario
          </button>
          <h2 className="font-display text-3xl font-semibold text-tinta">¿Quién va?</h2>
          <p className="flex items-center gap-2 font-bold text-tinta">
            <Emoji name={sportEmoji(court.sport)} alt="" size={32} />
            {court.name} · {formatMXN(court.hourlyPriceCents)}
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
          {clabe ? (
            <p className="tile flex items-center gap-3 p-4 font-bold text-tinta">
              <Emoji name="bank" alt="" size={32} />
              CLABE ···{clabeLast4(clabe)}
            </p>
          ) : (
            <label className="text-sm font-bold text-tinta">
              <span className="mb-1 flex items-center gap-2"><Emoji name="bank" alt="" size={28} /> Tu CLABE</span>
              <input className="field font-normal" name="clabe" required inputMode="numeric" autoComplete="off" placeholder="18 dígitos" />
            </label>
          )}
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl font-semibold text-tinta">La banda</h3>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-sol size-12 px-0" aria-label="Quitar jugador" onClick={() => setCount((value) => Math.max(1, value - 1))}>−</button>
              <span className="min-w-6 text-center font-bold">{count}</span>
              <button type="button" className="btn btn-sol size-12 px-0" aria-label="Sumar jugador" onClick={() => setCount((value) => Math.min(22, value + 1))}>+</button>
            </div>
          </div>
          {rows.map((index) => (
            <div key={index} className="tile flex flex-col gap-2 p-3">
              <input className="field" name="playerName" required placeholder={`Nombre ${index + 1}`} autoComplete="name" />
              <input className="field" name="playerPhone" required inputMode="numeric" placeholder="Celular de 10 dígitos" autoComplete="tel" />
              <input className="field" name="playerEmail" type="email" placeholder="Correo, si ya tiene cuenta (opcional)" autoComplete="email" />
            </div>
          ))}
          {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{state.error}</p> : null}
          <SubmitButton pendingLabel="Armando…">Apartar con {formatMXN(court.depositCents ?? 0)}</SubmitButton>
        </section>
      ) : null}
    </form>
  );
}

function dayTitle(key: string, today: string, tomorrow: string): string {
  if (key === today) return "Hoy";
  if (key === tomorrow) return "Mañana";
  const date = new Date(`${key}T12:00:00-06:00`);
  const part = (type: "weekday" | "day" | "month") =>
    new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", [type]: type === "day" ? "numeric" : "short" })
      .format(date)
      .replace(/\./g, "");
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

function freeLabel(count: number): string {
  if (count === 0) return "Sin horarios";
  if (count === 1) return "1 hora libre";
  return `${count} horas libres`;
}

function hourLabel(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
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
