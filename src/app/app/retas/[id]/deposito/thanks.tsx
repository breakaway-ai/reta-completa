"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Emoji } from "@/components/emoji";

export function DepositThanks({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => router.push(href), reduced ? 700 : 1700);
    return () => window.clearTimeout(timer);
  }, [href, router]);
  return (
    <section className="thanks-pop tile flex w-full flex-col items-center gap-3 px-6 py-10 text-center">
      <Emoji name="party" alt="" size={88} />
      <h2 className="font-display text-4xl font-semibold text-tinta">¡Gracias!</h2>
      <p className="text-xl font-bold text-tinta">Ya recibimos tu pago</p>
    </section>
  );
}
