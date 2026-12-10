"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function Plus() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="white" strokeWidth="3.2">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

export function ArmarButton({ className = "" }: { className?: string }) {
  return (
    <Link href="/app/retas/nueva" className={`btn btn-primary btn-pop btn-lg gap-2 ${className}`}>
      <Plus />
      Armar reta
    </Link>
  );
}

export function MobileArmar() {
  const path = usePathname() ?? "";
  const payment = path.includes("/deposito") || path.startsWith("/pagar");
  if (payment || path.startsWith("/app/ajustes") || path.startsWith("/app/retas/nueva") || path.startsWith("/app/canchas")) return null;
  return <ArmarButton className="fab-mobile fixed right-4 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-50 px-5" />;
}