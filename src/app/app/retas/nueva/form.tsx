"use client";

import { useActionState, useMemo, useState, type ReactNode } from "react";
import { createRetaAction, type FormState } from "@/app/app/actions";
import { formatMXN } from "@/lib/domain/money";
import { SPORT_LABEL, type Court, type PayMode } from "@/lib/domain/model";

const empty: FormState = {};

function Section({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-extrabold text-cancha">{kicker}</p>
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

export function CreateRetaForm({
  courts,
  defaultDeposit,
  defaultMode,
  clabe,
  phone,
}: {
  courts: Court[];
  defaultDeposit: number;
  defaultMode: PayMode;
  clabe: string | null;
  phone: string | null;
}) {
  const [state, action, pending] = useActionState(createRetaAction, empty);
  const [count, setCount] = useState(3);
  const [courtId, setCourtId] = useState(courts[0]?.id ?? "");
  const [mode, setMode] = useState<PayMode>(defaultMode);
  const court = courts.find((item) => item.id === courtId);
  const rows = useMemo(() => Array.from({ length: count }, (_, index) => index), [count]);
  return (
    <form action={action} className="mt-4 flex flex-col gap-8 pb-24 md:pb-0">
      <Section kicker="1 · La cancha" title="¿Dónde juegan?">
        <fieldset className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {courts.map((item) => (
            <label
              key={item.id}
              className={`card flex min-h-20 cursor-pointer items-start gap-3 p-4 ${courtId === item.id ? "ring-2 ring-cancha" : ""}`}
            >
              <input className="sr-only" type="radio" name="courtId" value={item.id} checked={courtId === item.id} onChange={() => setCourtId(item.id)} />
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cancha text-lg text-papel" aria-hidden>
                {item.sport === "futbol" ? "⚽" : item.sport === "tenis" ? "🎾" : item.sport === "basquet" ? "🏀" : "🏓"}
              </span>
              <span className="min-w-0">
                <span className="text-xs font-extrabold tracking-wide text-cancha uppercase">{SPORT_LABEL[item.sport]}</span>
                <span className="mt-0.5 block font-display text-xl font-semibold">{item.name}</span>
                <span className="text-sm text-tinta-suave">
                  {item.venue} · {formatMXN(item.hourlyPriceCents)} / hora
                  {item.depositCents ? ` · apartas ${formatMXN(item.depositCents)}` : ""}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </Section>

      <Section kicker="2 · El equipo" title="¿Cómo se llaman?">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="text-sm font-bold">
            Nombre del equipo
            <input className="field mt-1 font-normal" name="teamName" required placeholder="Halcones" autoComplete="organization" />
          </label>
          <label className="text-sm font-bold">
            Tu cel, para el apartado
            <input className="field mt-1 font-normal" name="captainPhone" required inputMode="numeric" placeholder="10 dígitos" autoComplete="tel" defaultValue={phone ?? ""} />
          </label>
        </div>
      </Section>

      <Section kicker="3 · La lana" title="¿Cuándo y cuánto?">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="text-sm font-bold md:col-span-2">
            Fecha y hora
            <input className="field mt-1 font-normal" type="datetime-local" name="startsAt" required />
          </label>
          <label className="text-sm font-bold">
            ¿Cuánto sale la hora?
            <input className="field mt-1 font-normal" name="total" required inputMode="decimal" defaultValue={court ? (court.hourlyPriceCents / 100).toFixed(0) : ""} key={courtId} />
          </label>
          <label className="text-sm font-bold">
            ¿Con cuánto la apartas?
            <input
              className="field mt-1 font-normal"
              name="deposit"
              required
              inputMode="decimal"
              key={`dep-${courtId}`}
              defaultValue={((court?.depositCents ?? defaultDeposit) / 100).toFixed(0)}
            />
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-bold">¿A quién le cae el dinero?</legend>
          <label className={`card flex min-h-16 items-start gap-3 p-4 ${mode === "captain" ? "ring-2 ring-cancha" : ""}`}>
            <input className="mt-1 size-5" type="radio" name="paymentMode" value="captain" checked={mode === "captain"} onChange={() => setMode("captain")} />
            <span>
              <span className="block font-bold">A ti, el capi</span>
              <span className="text-sm text-tinta-suave">Las partes te llegan. Al final le pasas al dueño lo que falta, con el nombre del equipo.</span>
            </span>
          </label>
          <label className={`card flex min-h-16 items-start gap-3 p-4 ${mode === "direct" ? "ring-2 ring-cancha" : ""}`}>
            <input className="mt-1 size-5" type="radio" name="paymentMode" value="direct" checked={mode === "direct"} onChange={() => setMode("direct")} />
            <span>
              <span className="block font-bold">Directo al dueño</span>
              <span className="text-sm text-tinta-suave">Apartado y partes caen en su cuenta. Tú no juntas nada.</span>
            </span>
          </label>
        </fieldset>
        {mode === "captain" ? (
          <label className="text-sm font-bold">
            Tu CLABE, ahí caen las partes
            <input className="field mt-1 font-normal" name="clabe" required defaultValue={clabe ?? ""} inputMode="numeric" autoComplete="off" />
          </label>
        ) : (
          <input type="hidden" name="clabe" value={clabe ?? ""} />
        )}
      </Section>

      <Section kicker="4 · La banda" title="¿Quién va?">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-tinta-suave">Nombre y cel de 10 dígitos. Cada quien paga su parte.</p>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-sol size-12 px-0" aria-label="Quitar jugador" onClick={() => setCount((value) => Math.max(1, value - 1))}>
              −
            </button>
            <span className="min-w-6 text-center font-bold tabular-nums">{count}</span>
            <button type="button" className="btn btn-sol size-12 px-0" aria-label="Sumar jugador" onClick={() => setCount((value) => Math.min(22, value + 1))}>
              +
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {rows.map((index) => (
            <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input className="field" name="playerName" required placeholder={`Nombre ${index + 1}`} autoComplete="name" />
              <input className="field" name="playerPhone" required inputMode="numeric" placeholder="Celular" autoComplete="tel" />
            </div>
          ))}
        </div>
      </Section>

      {state.error ? <p className="rounded-xl bg-arcilla-soft px-3 py-3 font-semibold text-arcilla">{state.error}</p> : null}
      <div className="fixed inset-x-0 bottom-[4.75rem] z-30 border-t border-line bg-papel px-4 py-3 md:static md:z-auto md:border-0 md:bg-transparent md:px-0 md:py-0">
        <button className="btn btn-primary btn-lg w-full" disabled={pending || courts.length === 0}>
          {pending ? "Apartando…" : "Apartar la hora"}
        </button>
      </div>
    </form>
  );
}
