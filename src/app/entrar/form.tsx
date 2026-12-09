"use client";

import { useActionState, useState } from "react";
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

export function AuthForm({ alta, role, mock }: { alta: boolean; role: "captain" | "owner"; mock: boolean }) {
  const action = alta ? signUp : signIn;
  const [state, formAction, pending] = useActionState(action, empty);
  return (
    <form action={formAction} className="card flex flex-col gap-4 p-6">
      <input type="hidden" name="role" value={role} />
      {alta ? (
        <label className="flex flex-col gap-1 text-sm font-bold">
          Nombre
          <input className="field font-normal" name="name" required placeholder="Beto Ríos" />
        </label>
      ) : null}
      <label className="flex flex-col gap-1 text-sm font-bold">
        Correo o celular
        <input className="field font-normal" name="login" required placeholder="beto@reta.completa o 5511111111" autoComplete="username" />
      </label>
      <PasswordField alta={alta} />
      {state.error ? <p className="rounded-xl bg-arcilla-soft px-3 py-2 text-sm font-semibold text-arcilla">{state.error}</p> : null}
      {state.notice ? <p className="rounded-xl bg-menta px-3 py-2 text-sm font-semibold text-cancha-deep">{state.notice}</p> : null}
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Un momento…" : alta ? "Crear cuenta" : "Entrar"}
      </button>
      {mock && !alta ? (
        <p className="text-sm text-tinta-suave">
          Cuentas de prueba: <strong>beto@reta.completa</strong> (capitán) y <strong>lupe@reta.completa</strong> (dueña).
          Contraseña <strong>reta-demo</strong>.
        </p>
      ) : null}
    </form>
  );
}
