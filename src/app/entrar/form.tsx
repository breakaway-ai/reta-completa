"use client";

import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "./actions";

const empty: AuthState = {};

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
      <label className="flex flex-col gap-1 text-sm font-bold">
        Contraseña
        <input className="field font-normal" name="password" type="password" required minLength={6} autoComplete={alta ? "new-password" : "current-password"} />
      </label>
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
