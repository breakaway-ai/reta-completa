"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function LiveRefresh({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(timer);
  }, [router, href]);
  return null;
}

export function Countdown({ until }: { until: string }) {
  const router = useRouter();
  const [label, setLabel] = useState("--:--");
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, new Date(until).getTime() - Date.now());
      if (left === 0) router.refresh();
      const minutes = Math.floor(left / 60000);
      const seconds = Math.floor((left % 60000) / 1000);
      setLabel(`${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [router, until]);
  return <p className="font-display text-5xl font-semibold tabular-nums text-cancha-deep">{label}</p>;
}
