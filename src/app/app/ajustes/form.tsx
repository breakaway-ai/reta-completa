"use client";

import { useActionState, useState } from "react";
import { updateProfileAction, type FormState } from "@/app/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { Emoji } from "@/components/emoji";
import type { ClabeView } from "@/lib/pey/account";

const empty: FormState = {};

function ClabeStatus({ view, detail }: { view: ClabeView; detail: string | null }) {
  if (view === "none") {
    return <p className="mt-2 text-sm font-bold text-tinta">Aún no guardas tu CLABE. Ahí caen las partes de tu banda.</p>;
  }
  if (view === "active") {
    return (
      <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-cancha px-3 py-2 text-sm font-extrabold text-papel">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="white" strokeWidth="2.6" aria-hidden>
          <path d="M3.2 8.4 6.3 11.6 12.8 4.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Activa, ya puede recibir pagos
      </p>
    );
  }
  if (view === "error") {
    return (
      <p className="mt-2 flex items-center gap-2 rounded-2xl border-2 border-cancha px-3 py-2 text-sm font-bold text-tinta">
        <Emoji name="alarm" alt="" size={28} />
        {detail ?? "El banco no pudo activar esta CLABE. Prueba con otra."}
      </p>
    );
  }
  return (
    <p className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-cancha bg-papel px-3 py-2 text-sm font-extrabold text-cancha">
      <Emoji name="hourglass" alt="" size={22} />
      En revisión
    </p>
  );
}

export function SettingsForm({
  name,
  email,
  phone,
  clabeMask,
  clabeView,
  clabeDetail,
}: {
  name: string;
  email: string | null;
  phone: string | null;
  clabeMask: string | null;
  clabeView: ClabeView;
  clabeDetail: string | null;
}) {
  const [state, action] = useActionState(updateProfileAction, empty);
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
        <ClabeStatus view={clabeView} detail={clabeDetail} />
      </div>
      {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{state.error}</p> : null}
      <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
    </form>
  );
}
