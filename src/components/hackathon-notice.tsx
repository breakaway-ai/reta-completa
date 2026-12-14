import Link from "next/link";

/** Copy compartido: demo del hackatón, reservas ficticias, cobros a cuenta de prueba. */
export const HACKATHON_DEMO_LEAD =
  "Demostración del Hackatón México 2026. Las canchas y las reservas son ficticias; no hay negocio real ni entrega de horarios.";

export const HACKATHON_DEMO_PAYMENTS =
  "Los cobros CoDi son reales pero en modo prueba: al banco solo se le pide $0.01 por movimiento. Ese dinero va a una cuenta de demostración, no a los dueños de cancha que ves en la app, y no hay devoluciones automáticas.";

export function HackathonNoticeBanner({ className = "" }: { className?: string }) {
  return (
    <aside
      role="note"
      className={`rounded-2xl border-2 border-cancha/35 bg-arcilla-soft px-3 py-2.5 text-xs leading-snug text-tinta sm:px-4 sm:py-3 sm:text-sm ${className}`}
    >
      <p className="font-extrabold text-cancha-deep">{HACKATHON_DEMO_LEAD}</p>
      <p className="mt-1.5 sm:mt-2">{HACKATHON_DEMO_PAYMENTS}</p>
      <p className="mt-1.5 text-tinta-suave sm:mt-2">
        Detalle en{" "}
        <Link href="/terminos" className="font-bold text-cancha-deep underline">
          términos
        </Link>
        .
      </p>
    </aside>
  );
}