"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CastLoop } from "./cast";

const FRIENDS = [
  { name: "Ana", amount: "$300", left: "22%", top: "22%" },
  { name: "Luis", amount: "$300", left: "50%", top: "18%" },
  { name: "Diego", amount: "$300", left: "76%", top: "18%" },
] as const;

/** El capi parte la hora. Los checks caen sobre el equipo, no sobre el celular. */
export function SplitDemo() {
  const root = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);
  const played = useRef(false);
  const [paid, setPaid] = useState(0);
  const [running, setRunning] = useState(false);

  function clear() {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }

  const play = useCallback((reduced = false) => {
    clear();
    if (reduced) {
      setPaid(FRIENDS.length);
      setRunning(false);
      return;
    }
    setRunning(true);
    setPaid(0);
    FRIENDS.forEach((_, index) => {
      const id = window.setTimeout(
        () => {
          setPaid(index + 1);
          if (index === FRIENDS.length - 1) setRunning(false);
        },
        700 + index * 650,
      );
      timers.current.push(id);
    });
  }, []);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || played.current) return;
        played.current = true;
        play(reduced);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clear();
    };
  }, [play]);

  const done = paid === FRIENDS.length;

  return (
    <section
      ref={root}
      id="partir"
      className="scroll-mt-24"
      aria-labelledby="partir-titulo"
    >
      <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div data-reveal className="mx-auto w-40 sm:w-52 lg:w-full">
          <CastLoop
            webp="/landing/capitan.webp"
            png="/landing/capitan.png"
            width={320}
            height={540}
            alt="Beto, el capi, muestra el celular con el que parte la hora."
          />
          <p className="text-center text-sm font-extrabold text-cancha-deep">
            Beto, el capi
          </p>
        </div>
        <div>
          <p className="text-sm font-extrabold tracking-wide text-cancha uppercase">
            El momento
          </p>
          <h2
            id="partir-titulo"
            className="font-display text-section mt-2 max-w-[16ch] font-semibold text-cancha-deep"
          >
            El capi parte la cancha. El equipo se anota.
          </h2>
          <p className="mt-3 max-w-[52ch] text-tinta-suave">
            La hora cuesta $1,200 y son 4, contando a Beto: $300 cada quien.
            Beto paga su apartado de $200 con CoDi y la hora queda apartada en
            automático. A Ana, Luis y Diego les llega su cobro CoDi de $300,
            directo a la cancha. Cuando cae el último, la app le genera a Beto
            el cobro CoDi de los $100 que le faltan de su parte.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => play(false)}
              disabled={running}
            >
              {done
                ? "Partir otra vez"
                : running
                  ? "Cobrando…"
                  : "Partir la hora"}
            </button>
            <p
              className="text-sm font-bold text-tinta-suave"
              aria-live="polite"
            >
              {paid === 0
                ? "Nadie ha pagado su parte."
                : done
                  ? "3 de 3. ya pagaron."
                  : `${paid} de 3 ya pagaron.`}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-8 w-full max-w-[560px]">
        <ul className="flex flex-col gap-2 md:hidden">
          {FRIENDS.map((friend, index) => (
            <li
              key={friend.name}
              className={`flex min-h-11 items-center justify-between gap-3 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold ${paid > index ? "border-cancha bg-cancha text-papel" : "border-cancha bg-papel text-cancha"}`}
            >
              <span>{friend.name}</span>
              <span className="font-display text-base tabular-nums">
                {paid > index ? "Ya pagó" : friend.amount}
              </span>
            </li>
          ))}
        </ul>
        <div className="relative mt-5 md:mt-2">
          {FRIENDS.map((friend, index) => (
            <p
              key={friend.name}
              className={`pay-chip hidden md:flex ${paid > index ? "is-paid" : ""}`}
              style={{ left: friend.left, top: friend.top }}
            >
              <span aria-hidden>{paid > index ? "✓" : "·"}</span>
              {friend.name} {friend.amount}
              <span className="font-bold">
                {paid > index ? "Ya pagó" : "Pendiente"}
              </span>
            </p>
          ))}
          <CastLoop
            webp="/landing/jugadores.webp"
            png="/landing/jugadores.png"
            width={1080}
            height={900}
            alt="Ana, Luis y Diego miran su celular mientras les llega el cobro."
            className="w-full"
            sharp={done}
          />
          {done ? (
            <p className="mt-3 rounded-2xl bg-cancha-deep px-4 py-3 text-center text-sm font-semibold text-crema">
              Ya pagaron todos. La app le generó a Beto el cobro CoDi de los
              $100 que le faltan de su parte.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
