"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Blanco sobre la cancha azul; azul al entrar en las secciones blancas. */
export function LandingHeader() {
  const [onLight, setOnLight] = useState(false);

  useEffect(() => {
    const court = document.getElementById("cancha");
    if (!court) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnLight(!entry?.isIntersecting),
      { rootMargin: "-72px 0px 0px 0px", threshold: 0 },
    );
    observer.observe(court);
    return () => observer.disconnect();
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[background-color,color,border-color] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
        onLight ? "border-transparent bg-cancha text-papel" : "border-line bg-papel text-cancha"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="min-w-0">
          <p className="font-display text-xl leading-none font-semibold tracking-tight sm:text-2xl">Reta Completa</p>
          <p className="mt-1 text-[0.7rem] font-bold tracking-wider uppercase opacity-80">Jue · 21:00</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/entrar" className={`btn px-3 ${onLight ? "btn-on-dark" : "btn-ghost"}`}>
            Entrar
          </Link>
          <Link href="/entrar?alta=1" className={`btn px-4 ${onLight ? "btn-sol" : "btn-primary"}`}>
            Armar
          </Link>
        </div>
      </div>
    </header>
  );
}
