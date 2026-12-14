"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HACKATHON_DEMO_LEAD, HACKATHON_DEMO_PAYMENTS } from "@/components/hackathon-notice";

const LINKS = [
  { href: "/privacidad", label: "Aviso de privacidad" },
  { href: "/terminos", label: "Términos" },
  { href: "/contacto", label: "Contacto" },
];

export function SiteFooter({ home = false }: { home?: boolean }) {
  const path = usePathname() ?? "";
  if (path.startsWith("/app") || path.startsWith("/entrar") || path.startsWith("/pagar")) return null;
  return (
    <footer className="mt-auto w-full border-t border-line bg-papel">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-6 text-sm text-tinta-suave sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p>
          <span className="font-display text-base font-semibold text-cancha-deep">Reta Completa</span>
          <span className="mt-1 block">Breakaway AI · Hecho en México para el Hackatón México 2026</span>
          <span className="mt-2 block max-w-md text-xs leading-snug">{HACKATHON_DEMO_LEAD}</span>
          <span className="mt-1 block max-w-md text-xs leading-snug">{HACKATHON_DEMO_PAYMENTS}</span>
        </p>
        <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center font-semibold text-cancha-deep">
              {link.label}
            </Link>
          ))}
          {home ? null : (
            <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-cancha-deep">
              Inicio
            </Link>
          )}
        </nav>
        <p>© 2026</p>
      </div>
    </footer>
  );
}
