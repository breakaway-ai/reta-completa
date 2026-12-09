"use client";

import { useActionState } from "react";
import { createCourtAction, type FormState } from "@/app/app/actions";

const empty: FormState = {};

export default function NuevaCanchaPage() {
  const [state, action, pending] = useActionState(createCourtAction, empty);
  return (
    <main className="flex max-w-xl flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold">Nueva cancha</h1>
      <form action={action} className="flex flex-col gap-3">
        <input className="field" name="name" required placeholder="Nombre de la cancha" />
        <input className="field" name="venue" placeholder="Lugar o club" />
        <select className="field" name="sport" defaultValue="futbol">
          <option value="futbol">Fútbol</option>
          <option value="padel">Pádel</option>
          <option value="tenis">Tenis</option>
          <option value="basquet">Básquet</option>
        </select>
        <input className="field" name="price" required inputMode="decimal" placeholder="Precio por hora" />
        <input className="field" name="clabe" required inputMode="numeric" placeholder="CLABE de 18 dígitos" />
        {state.error ? <p className="font-semibold text-arcilla">{state.error}</p> : null}
        <button className="btn btn-primary" disabled={pending}>
          Guardar cancha
        </button>
      </form>
    </main>
  );
}
