"use client";

import { useFormStatus } from "react-dom";

export function SendChargeButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="shrink-0 rounded-full bg-cancha px-3 py-2 text-sm font-extrabold text-papel disabled:opacity-60"
    >
      {pending ? "Enviando…" : "Enviar cobro"}
    </button>
  );
}
