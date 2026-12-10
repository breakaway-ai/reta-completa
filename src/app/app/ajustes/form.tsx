"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { updateProfileAction, type FormState } from "@/app/app/actions";
import { SubmitButton } from "@/components/submit-button";
import { Emoji } from "@/components/emoji";
import { clabeLengthError } from "@/lib/domain/clabe";
import type { ClabeView } from "@/lib/pey/account";

const empty: FormState = {};

function statusLabel(view: ClabeView, detail: string | null): string | null {
  if (view === "active") return "Activa";
  if (view === "pending") return "En revisión";
  if (view === "error") return detail ?? "Rechazada";
  return null;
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
  const [nameValue, setNameValue] = useState(name);
  const [phoneValue, setPhoneValue] = useState(phone ?? "");
  const [clabeValue, setClabeValue] = useState("");
  const clabeError = clabeLengthError(clabeValue);
  const dirty =
    nameValue.trim() !== name || phoneValue.trim() !== (phone ?? "") || clabeValue.replace(/\D/g, "").length > 0;
  const label = statusLabel(clabeView, clabeDetail);
  const clabeClass =
    clabeView === "active"
      ? "flex w-full items-center justify-between gap-3 rounded-2xl bg-[#E7F6EA] px-4 py-3 text-left font-bold"
      : `field flex w-full cursor-pointer items-center justify-between gap-3 text-left font-normal ${clabeView === "pending" ? "field-review" : ""}`;
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="text-sm font-bold text-tinta">
        <span className="mb-1 flex items-center gap-2"><Emoji name="person" alt="" size={28} /> Nombre</span>
        <input className="field font-normal" name="name" required value={nameValue} onChange={(event) => setNameValue(event.target.value)} />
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
        <input className="field font-normal" name="phone" inputMode="numeric" value={phoneValue} onChange={(event) => setPhoneValue(event.target.value)} placeholder="10 dígitos" />
      </label>
      <div className="text-sm font-bold text-tinta">
        <span className="mb-1 flex items-center gap-2"><Emoji name="bank" alt="" size={28} /> CLABE</span>
        {clabeMask && !editClabe ? (
          <button type="button" className={clabeClass} onClick={() => setEditClabe(true)}>
            <span>{clabeMask}</span>
            {label ? <span className="shrink-0 text-sm font-extrabold">{label}</span> : <span className="text-sm text-cancha">Cambiar</span>}
          </button>
        ) : (
          <input
            className="field font-normal"
            name="clabe"
            inputMode="numeric"
            placeholder="18 dígitos"
            autoComplete="off"
            value={clabeValue}
            onChange={(event) => {
              setClabeValue(event.target.value);
              event.target.setCustomValidity(clabeLengthError(event.target.value) ?? "");
            }}
          />
        )}
        {clabeView === "none" ? <p className="mt-2 text-sm font-bold text-tinta">Aún no guardas tu CLABE. Ahí caen las partes de tu banda.</p> : null}
        {clabeError ? <p className="mt-2 font-bold text-tinta">{clabeError}</p> : null}
      </div>
      <section className="tile flex flex-col items-start gap-3 p-5 text-left">
        <Emoji name="stadium" alt="" size={56} />
        <h2 className="font-display text-2xl font-semibold text-tinta">¿Quieres registrar tu cancha?</h2>
        <p className="text-tinta">Demo. Las canchas ya vienen cargadas. Después el dueño podrá subir la suya.</p>
        <Link className="btn btn-primary btn-pop" href="/contacto">Contáctanos</Link>
      </section>
      {state.error ? <p className="rounded-2xl bg-arcilla-soft px-3 py-3 font-semibold text-tinta">{state.error}</p> : null}
      <SubmitButton pendingLabel="Guardando…" disabled={!dirty || Boolean(clabeError)}>Guardar</SubmitButton>
    </form>
  );
}
