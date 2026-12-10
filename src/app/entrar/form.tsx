"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { signIn, signUp, type AuthState } from "./actions";

const empty: AuthState = {};

function EyeIcon({ off }: { off: boolean }) {
  return off ? (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 3l18 18" strokeLinecap="round" />
      <path d="M10.6 10.6A2 2 0 0 0 12 14a2 2 0 0 0 1.4-.6" strokeLinecap="round" />
      <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 9.3 3.1 11 7-1 2.2-2.6 4.1-4.6 5.4M6.1 6.1C4.2 7.4 2.7 9.2 2 11c1.7 3.9 6 7 10 7 1.1 0 2.2-.2 3.2-.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function PasswordField({ alta }: { alta: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="flex flex-col gap-1 text-sm font-bold">
      Contraseña
      <span className="relative">
        <input
          className="field pr-12 font-normal"
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={6}
          placeholder="••••••••"
          autoComplete={alta ? "new-password" : "current-password"}
        />
        <button
          type="button"
          className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-cancha"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          onClick={() => setVisible((value) => !value)}
        >
          <EyeIcon off={visible} />
        </button>
      </span>
    </label>
  );
}

export function AuthForm({ alta, mock }: { alta: boolean; mock: boolean }) {
  const action = alta ? signUp : signIn;
  const [state, formAction] = useActionState(action, empty);
  useEffect(() => {
    if (state.next) window.location.assign(state.next);
  }, [state.next]);
  return (
    <form action={formAction} className="card flex flex-col gap-4 p-6">
      {alta ? (
        <label className="flex flex-col gap-1 text-sm font-bold">
          Nombre
          <input className="field font-normal" name="name" required placeholder="Beto" autoComplete="name" />
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-sm font-bold">
        Correo
        <input
          className="field font-normal"
          name="email"
          required
          type="email"
          inputMode="email"
          placeholder="beto@correo.com"
          autoComplete="email"
          onInput={(event) => {
            const value = event.currentTarget.value.trim();
            const digits = value.replace(/\D/g, "");
            event.currentTarget.setCustomValidity(
              !alta && digits.length >= 10 && !value.includes("@") ? "Entras con tu correo, no con el celular." : "",
            );
          }}
        />
      </label>
      <PasswordField alta={alta} />
      {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 text-sm font-semibold text-arcilla">{state.error}</p> : null}
      {state.notice ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 text-sm font-semibold text-cancha">{state.notice}</p> : null}
      <SubmitButton pendingLabel="Entrando…" className="btn btn-primary btn-pop btn-lg w-full">
        {state.next ? "Entrando…" : alta ? "Crear cuenta" : "Entrar"}
      </SubmitButton>
      {mock && !alta ? (
        <p className="text-sm text-tinta-suave">
          Prueba con <strong>beto@reta.completa</strong>. Contraseña <strong>reta-demo</strong>.
        </p>
      ) : null}
    </form>
  );
}
