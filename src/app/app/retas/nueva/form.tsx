"use client";

import { useActionState, useMemo, useState } from "react";
import { createRetaAction, type FormState } from "@/app/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { Emoji } from "@/components/emoji";
import { clabeLast4, clabeLengthError } from "@/lib/domain/clabe";
import { formatMXN } from "@/lib/domain/money";
import { captainBill, captainCanCollectShares } from "@/lib/domain/share";
import { SPORT_LABEL, type CodiStatus, type Court, type PayMode } from "@/lib/domain/model";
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
  codiStatus,
  ownerByCourtId,
}: {
  courts: Court[];
  reservations: Pick<Reservation, "id" | "courtId" | "startsAt" | "endsAt" | "status">[];
  clabe: string | null;
  phone: string | null;
  codiStatus: CodiStatus;
  ownerByCourtId: Record<string, string>;
}) {
  const [state, action] = useActionState(createRetaAction, empty);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [courtId, setCourtId] = useState("");
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [count, setCount] = useState(3);
  const [week, setWeek] = useState(0);
  const court = courts.find((item) => item.id === courtId);
  const horizon = useMemo(() => nextDayKeys(new Date(), 21), []);
  const slots = useMemo(
    () => (court ? upcomingSlots(court, reservations, new Date(), 21) : []),
    [court, reservations],
  );
  const days = useMemo(() => {
    const groups = new Map<string, TimeSlot[]>();
    for (const item of slots) {
      const key = cdmxDayKey(item.startsAt);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return horizon.slice(week * 7, week * 7 + 7).map((key) => ({ key, slots: groups.get(key) ?? [] }));
  }, [horizon, slots, week]);
  const chosenDay = horizon.includes(dayKey ?? "")
    ? { key: dayKey as string, slots: slots.filter((item) => cdmxDayKey(item.startsAt) === dayKey) }
    : null;
  const todayKey = horizon[0] ?? "";
  const rows = useMemo(() => Array.from({ length: count }, (_, index) => index), [count]);

  return (
    <form action={action} className="mt-4 flex flex-col gap-5 pb-6">
      <ol className="flex items-center gap-2" aria-label="Pasos">
        {[
          ["stadium", "Cancha"],
          ["alarm", "Hora"],
          ["people", "Banda"],
          ["coin", "Reparto"],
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
          <div className="grid grid-cols-2 gap-3">
            {courts.map((item) => (
              <button
                key={item.id}
                type="button"
                className="tile flex min-h-40 flex-col items-center gap-1 p-3 text-center"
                onClick={() => {
                  setCourtId(item.id);
                  setDayKey(null);
                  setSlot(null);
                  setWeek(0);
                  setStep(2);
                }}
              >
                <Emoji name={sportEmoji(item.sport)} alt="" size={48} />
                <span className="text-[10px] font-extrabold tracking-wide text-cancha uppercase">{item.label ?? SPORT_LABEL[item.sport]}</span>
                <span className="font-display text-lg leading-tight font-semibold text-tinta">{item.name}</span>
                <span className="text-xs text-tinta">
                  {formatMXN(item.hourlyPriceCents)}
                  {item.depositCents ? ` · ${formatMXN(item.depositCents)}` : ""}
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
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="btn btn-ghost min-h-11 px-3" disabled={week === 0} onClick={() => setWeek((value) => Math.max(0, value - 1))}>
              ← Semana
            </button>
            <button type="button" className="btn btn-ghost min-h-11 px-3" disabled={week >= 2} onClick={() => setWeek((value) => Math.min(2, value + 1))}>
              Semana →
            </button>
          </div>
          {days.every((day) => day.slots.length === 0 || day.key < todayKey) ? <p className="text-tinta">Esta semana no tiene horarios libres.</p> : null}
          <div className="grid grid-cols-2 gap-3">
            {days.map((day) => {
              const past = day.key < todayKey;
              const free = past ? 0 : day.slots.length;
              const when = day.key === todayKey ? "Hoy" : day.key === (horizon[1] ?? "") ? "Mañana" : dayWeekday(day.key);
              return (
                <button
                  key={day.key}
                  type="button"
                  data-day={day.key}
                  disabled={past || free === 0}
                  className="tile flex min-h-36 flex-col items-start justify-between p-4 text-left disabled:opacity-45"
                  onClick={() => setDayKey(day.key)}
                >
                  <span>
                    <span className="text-xs font-extrabold tracking-wide text-cancha uppercase">{when}</span>
                    <span className="mt-1 block font-display text-2xl leading-none font-semibold text-tinta">{dayDate(day.key)}</span>
                  </span>
                  <span className="text-sm font-bold text-tinta">{past ? "Ya pasó" : freeLabel(free)}</span>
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
            {court.name} · {dayTitle(chosenDay.key, todayKey, horizon[1] ?? "")}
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

      {court && slot && (step === 3 || step === 4) ? (
        <section className={step === 3 ? "flex flex-col gap-4" : "hidden"}>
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
            Nombre del equipo / nombre de la reserva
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
              <input
                className="field font-normal"
                name="clabe"
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="18 dígitos"
                onInput={(event) => event.currentTarget.setCustomValidity(clabeLengthError(event.currentTarget.value) ?? "")}
              />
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
          <button
            type="button"
            className="btn btn-primary btn-pop btn-lg w-full"
            onClick={(event) => {
              const form = event.currentTarget.form;
              if (!form?.reportValidity()) return;
              setStep(4);
            }}
          >
            Ver cómo se reparte
          </button>
        </section>
      ) : null}

      {step === 4 && court ? (
        <DivisionStep
          totalCents={court.hourlyPriceCents}
          depositCents={court.depositCents ?? 0}
          others={count}
          ownerName={ownerByCourtId[court.id] ?? "el dueño"}
          captainVerified={captainCanCollectShares(codiStatus)}
          onBack={() => setStep(3)}
          error={state.error}
        />
      ) : null}
    </form>
  );
}

function DivisionStep({
  totalCents,
  depositCents,
  others,
  ownerName,
  captainVerified,
  onBack,
  error,
}: {
  totalCents: number;
  depositCents: number;
  others: number;
  ownerName: string;
  captainVerified: boolean;
  onBack: () => void;
  error?: string;
}) {
  const defaultMode: PayMode = captainVerified ? "captain" : "direct";
  const [mode, setMode] = useState<PayMode>(defaultMode);
  let bill: ReturnType<typeof captainBill> | null = null;
  let problem: string | null = null;
  try {
    bill = captainBill(totalCents, depositCents, others);
  } catch (caught) {
    problem = caught instanceof Error ? caught.message : "No se pudo calcular el reparto.";
  }
  const same = bill ? new Set(bill.playerShares).size <= 1 : true;
  const each = bill?.playerShares[0] ?? 0;
  const captainClose = bill ? Math.max(0, bill.captainShareCents - depositCents) : 0;
  const payTarget = mode === "captain" && captainVerified ? "ti" : ownerName;
  return (
    <section className="flex flex-col gap-4">
      <button type="button" className="btn btn-ghost w-fit px-0" onClick={onBack}>
        ← La banda
      </button>
      <h2 className="font-display text-3xl font-semibold text-tinta">Así se paga</h2>
      <p className="text-tinta">Cada quien pone lo mismo, contándote. La cancha recibe el total.</p>
      <fieldset className="flex flex-col gap-2 border-0 p-0">
        <legend className="sr-only">A quién le pagan tus amigos</legend>
        <label
          className={`tile flex cursor-pointer flex-col gap-1 p-4 text-left ${mode === "captain" && captainVerified ? "ring-2 ring-cancha" : ""} ${captainVerified ? "" : "opacity-55"}`}
        >
          <span className="flex items-center gap-2">
            <input
              type="radio"
              name="paymentMode"
              value="captain"
              className="size-5 accent-cancha"
              checked={mode === "captain" && captainVerified}
              disabled={!captainVerified}
              onChange={() => setMode("captain")}
            />
            <span className="font-display text-lg font-semibold text-tinta">Que me paguen a mí</span>
          </span>
          <span className="text-sm text-tinta">Tus amigos te pagan su parte. Al final tú le pasas al dueño lo que falte después del apartado.</span>
          {!captainVerified ? (
            <span className="text-sm font-bold text-cancha">Tu cuenta CoDi está en revisión. Cuando Banxico la active, podrás usar esta opción.</span>
          ) : null}
        </label>
        <label className={`tile flex cursor-pointer flex-col gap-1 p-4 text-left ${mode === "direct" || !captainVerified ? "ring-2 ring-cancha" : ""}`}>
          <span className="flex items-center gap-2">
            <input
              type="radio"
              name="paymentMode"
              value="direct"
              className="size-5 accent-cancha"
              checked={mode === "direct" || !captainVerified}
              onChange={() => setMode("direct")}
            />
            <span className="font-display text-lg font-semibold text-tinta">Que le paguen a {ownerName}</span>
          </span>
          <span className="text-sm text-tinta">
            Tus amigos pagan directo al dueño. Tú solo cierras tu parte al final si el apartado no la cubre.
          </span>
        </label>
      </fieldset>
      <input type="hidden" name="paymentMode" value={captainVerified && mode === "captain" ? "captain" : "direct"} />
      {bill ? (
        <div className="flex flex-col gap-3">
          <div className="tile p-4">
            <p className="text-sm font-extrabold text-cancha">La cancha</p>
            <p className="font-display text-4xl font-semibold text-tinta">{formatMXN(totalCents)}</p>
            <p className="mt-1 font-bold text-tinta">Apartas {formatMXN(depositCents)} para tomarla.</p>
          </div>
          <div className="tile p-4">
            <p className="text-sm font-extrabold text-cancha">Quién juega</p>
            <p className="font-display text-3xl font-semibold text-tinta">{bill.people} personas, contándote</p>
            {others === 0 ? (
              <p className="mt-2 font-bold text-tinta">Juegas solo. No hay partes que cobrarle a nadie.</p>
            ) : same ? (
              <p className="mt-2 font-bold text-tinta">
                Cada jugador le paga {formatMXN(each)} a {payTarget}.
              </p>
            ) : (
              <p className="mt-2 font-bold text-tinta">
                Las partes van de {formatMXN(Math.min(...bill.playerShares))} a {formatMXN(Math.max(...bill.playerShares))} para {payTarget}. El centavo de más se reparte para que todo sume {formatMXN(totalCents)}.
              </p>
            )}
          </div>
          <div className="tile p-4">
            <p className="text-sm font-extrabold text-cancha">Tu parte</p>
            <p className="font-display text-4xl font-semibold text-tinta">{formatMXN(bill.captainShareCents)}</p>
            {mode === "captain" && captainVerified ? (
              <>
                <p className="mt-2 font-bold text-tinta">A la cancha todavía le faltan {formatMXN(bill.courtRemainderCents)}.</p>
                {bill.captainAddsCents > 0 ? (
                  <p className="mt-2 text-tinta">
                    Con lo que te pague la banda, pones {formatMXN(bill.captainAddsCents)} más de tu bolsa. Al final pagas a {ownerName} {formatMXN(bill.courtRemainderCents)} por CoDi.
                  </p>
                ) : null}
                {bill.captainKeepsCents > 0 ? (
                  <p className="mt-2 text-tinta">
                    Te quedas {formatMXN(bill.captainKeepsCents)} de lo que pague la banda y al final le mandas {formatMXN(bill.courtRemainderCents)} a {ownerName} por CoDi.
                  </p>
                ) : null}
                {bill.captainAddsCents === 0 && bill.captainKeepsCents === 0 ? (
                  <p className="mt-2 text-tinta">
                    Tu apartado ya es tu parte. Le mandas a {ownerName} lo que te paguen ({formatMXN(bill.courtRemainderCents)}) por CoDi al cerrar.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                {captainClose > 0 ? (
                  <p className="mt-2 text-tinta">
                    Al final te cobramos {formatMXN(captainClose)} por CoDi para {ownerName}. Es tu parte ({formatMXN(bill.captainShareCents)}) menos el apartado ({formatMXN(depositCents)}).
                  </p>
                ) : (
                  <p className="mt-2 text-tinta">
                    Tu apartado ya cubre tu parte. No te cobramos nada más al cerrar; el dueño ya recibió las partes de la banda.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{problem}</p>
      )}
      {error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{error}</p> : null}
      <SubmitButton pendingLabel="Armando…" disabled={!bill}>Apartar con {formatMXN(depositCents)}</SubmitButton>
    </section>
  );
}

function dayDate(key: string): string {
  const date = new Date(`${key}T12:00:00-06:00`);
  const part = (type: "weekday" | "day" | "month") =>
    new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", [type]: type === "day" ? "numeric" : "short" })
      .format(date)
      .replace(/\./g, "");
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

function dayWeekday(key: string): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long" })
    .format(new Date(`${key}T12:00:00-06:00`))
    .replace(/\./g, "");
}

function freeLabel(count: number): string {
  if (count === 0) return "Sin horas libres";
  if (count === 1) return "1 hora libre";
  return `${count} horas libres`;
}

function dayTitle(key: string, today: string, tomorrow: string): string {
  const date = dayDate(key);
  if (key === today) return `Hoy, ${date}`;
  if (key === tomorrow) return `Mañana, ${date}`;
  return date;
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
