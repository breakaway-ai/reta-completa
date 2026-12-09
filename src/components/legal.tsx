import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-5 py-10">
      <Link href="/" className="text-sm font-bold text-cancha">
        ← Reta Completa
      </Link>
      <h1 className="font-display text-4xl font-semibold text-cancha-deep">{title}</h1>
      <div className="flex flex-col gap-4 text-base leading-relaxed text-tinta">{children}</div>
    </main>
  );
}
