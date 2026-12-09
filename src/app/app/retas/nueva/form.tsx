"use client";

import { useActionState, useMemo, useState } from "react";
import { createRetaAction, type FormState } from "@/app/app/actions";
import { formatMXN } from "@/lib/domain/money";
import { SPORT_LABEL, type Court, type PayMode } from "@/lib/domain/model";

const empty: FormState = {};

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
    <form action={action} className="flex flex-col gap-6">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        {courts.map((item) => (
          <label key={item.id} className={`card cursor-pointer p-4 ${courtId === item.id ? "ring-2 ring-cancha" : ""}`}>
            <input className="sr-only" type="radio" name="courtId" value={item.id} checked={courtId === item.id} onChange={() => setCourtId(item.id)} />
            <span className="text-xs font-extrabold tracking-wide text-cancha uppercase">{SPORT_LABEL[item.sport]}</span>
            <span className="mt-1 block font-display text-2xl font-semibold">{item.name}</span>
            <span className="text-sm text-tinta-suave">
              {item.venue} · {formatMXN(item.hourlyPriceCents)} / hora
              {item.depositCents ? ` · apartado ${formatMXN(item.depositCents)}` : ""}
            </span>
            {item.availability ? <span className="mt-1 block text-xs text-tinta-suave">{item.availability}</span> : null}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold">
          Equipo
          <input className="field mt-1 font-normal" name="teamName" required placeholder="Halcones" />
        </label>
        <label className="text-sm font-bold">
          Tu celular
          <input className="field mt-1 font-normal" name="captainPhone" required inputMode="numeric" placeholder="10 dígitos" defaultValue={phone ?? ""} />
        </label>
        <label className="text-sm font-bold">
          Fecha y hora (CDMX)
          <input className="field mt-1 font-normal" type="datetime-local" name="startsAt" required />
        </label>
        <label className="text-sm font-bold">
          Costo total
          <input className="field mt-1 font-normal" name="total" required defaultValue={court ? (court.hourlyPriceCents / 100).toFixed(0) : ""} key={courtId} />
        </label>
        <label className="text-sm font-bold">
          Apartado
          <input
            className="field mt-1 font-normal"
            name="deposit"
            required
            key={`dep-${courtId}`}
            defaultValue={((court?.depositCents ?? defaultDeposit) / 100).toFixed(0)}
          />
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-bold">Cómo se cobra</legend>
        <label className="flex items-start gap-2">
          <input type="radio" name="paymentMode" value="captain" checked={mode === "captain"} onChange={() => setMode("captain")} />
          <span>Las partes le llegan al capitán. Al final él le paga al dueño, con el nombre del equipo. Es el camino de siempre.</span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="paymentMode" value="direct" checked={mode === "direct"} onChange={() => setMode("direct")} />
          <span>Cada parte y el apartado entran directo al dueño.</span>
        </label>
      </fieldset>
      {mode === "captain" ? (
        <label className="text-sm font-bold">
          Tu CLABE, donde caen las partes
          <input className="field mt-1 font-normal" name="clabe" required defaultValue={clabe ?? ""} inputMode="numeric" />
        </label>
      ) : (
        <input type="hidden" name="clabe" value={clabe ?? ""} />
      )}
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold">Jugadores</h2>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setCount((value) => Math.max(1, value - 1))}>
            −
          </button>
          <span className="font-bold tabular-nums">{count}</span>
          <button type="button" className="btn btn-ghost" onClick={() => setCount((value) => Math.min(22, value + 1))}>
            +
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {rows.map((index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-2">
            <input className="field" name="playerName" required placeholder={`Nombre ${index + 1}`} />
            <input className="field" name="playerPhone" required inputMode="numeric" placeholder="Celular 10 dígitos" />
          </div>
        ))}
      </div>
      {state.error ? <p className="rounded-xl bg-arcilla-soft px-3 py-2 font-semibold text-arcilla">{state.error}</p> : null}
      <button className="btn btn-primary btn-lg" disabled={pending || courts.length === 0}>
        {pending ? "Apartando…" : "Pedir el apartado"}
      </button>
    </form>
  );
}
