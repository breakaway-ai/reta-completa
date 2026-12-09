"use client";

import { useActionState, useState } from "react";
import { updateProfileAction, type FormState } from "@/app/app/actions";
import { Emoji } from "@/components/emoji";

const empty: FormState = {};

export function SettingsForm({
  name,
  email,
  phone,
  clabeMask,
}: {
  name: string;
  email: string | null;
  phone: string | null;
  clabeMask: string | null;
}) {
  const [state, action, pending] = useActionState(updateProfileAction, empty);
  const [editClabe, setEditClabe] = useState(!clabeMask);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="text-sm font-bold text-tinta">
        <span className="mb-1 flex items-center gap-2"><Emoji name="person" alt="" size={28} /> Nombre</span>
        <input className="field font-normal" name="name" required defaultValue={name} />
      </label>
      <div className="tile flex items-center gap-3 p-4">
        <Emoji name="memo" alt="" size={32} />
        <span>
          <span className="block text-xs font-extrabold text-cancha">Correo</span>
          <span className="font-bold text-tinta">{email ?? "Sin correo"}</span>
        </span>
      </div>
      <label className="text-sm font-bold text-tinta">
        <span className="mb-1 flex items-center gap-2"><Emoji name="phone" alt="" size={28} /> Celular</span>
        <input className="field font-normal" name="phone" inputMode="numeric" defaultValue={phone ?? ""} placeholder="10 dígitos" />
      </label>
      <div className="text-sm font-bold text-tinta">
        <span className="mb-1 flex items-center gap-2"><Emoji name="bank" alt="" size={28} /> CLABE</span>
        {clabeMask && !editClabe ? (
          <button type="button" className="tile flex w-full items-center justify-between p-4 font-bold" onClick={() => setEditClabe(true)}>
            {clabeMask}
            <span className="text-cancha">Cambiar</span>
          </button>
        ) : (
          <input className="field font-normal" name="clabe" inputMode="numeric" placeholder="18 dígitos" autoComplete="off" />
        )}
      </div>
      {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{state.error}</p> : null}
      <button className="btn btn-primary btn-pop btn-lg w-full" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
    </form>
  );
}
