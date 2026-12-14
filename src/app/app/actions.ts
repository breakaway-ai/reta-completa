"use server";

import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth/current";
import { cdmxInputToIso } from "@/lib/domain/concept";
import { pesosInputToCents } from "@/lib/domain/money";
import { peyMode } from "@/lib/env";
import { captainCanCollectShares } from "@/lib/domain/share";
import type { PayMode } from "@/lib/domain/model";
import { clabeLengthError, normalizeClabe } from "@/lib/domain/clabe";
import { toPhone10 } from "@/lib/domain/phone";
import {
  AppError,
  cancelDraft,
  createCourt,
  createReta,
  generatePaymentQr,
  isSport,
  saveCaptainClabe,
  parseRoster,
  resendCharge,
  simulatePayment,
} from "@/lib/service/flow";

export type FormState = { error?: string };

function fail(error: unknown): FormState {
  if (error instanceof AppError) return { error: error.message };
  if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
  console.error(error);
  return { error: "No se pudo guardar. Intenta otra vez." };
}

export async function createRetaAction(_prev: FormState, form: FormData): Promise<FormState> {
  const captain = await requireUser();
  try {
    const startsAt = cdmxInputToIso(String(form.get("startsAt") ?? ""));
    if (!startsAt) return { error: "Elige un horario." };
    const { snapshot } = await import("@/lib/service/read");
    const data = await snapshot();
    const court = data.courts.find((item) => item.id === String(form.get("courtId") ?? "") && item.active);
    if (!court || court.depositCents == null) return { error: "Esa cancha no está disponible." };
    const names = form.getAll("playerName").map(String);
    const phones = form.getAll("playerPhone").map(String);
    const emails = form.getAll("playerEmail").map(String);
    const phone = toPhone10(String(form.get("captainPhone") ?? "")) ?? captain.phone10;
    if (!phone) return { error: "Necesitamos tu celular de 10 dígitos para el apartado." };
    const clabeField = String(form.get("clabe") ?? "");
    const tooLong = clabeLengthError(clabeField);
    if (tooLong) return { error: tooLong };
    const modeRaw = String(form.get("paymentMode") ?? "direct");
    const paymentMode: PayMode = modeRaw === "captain" ? "captain" : "direct";
    if (paymentMode === "captain" && !captainCanCollectShares(captain.codiStatus)) {
      return { error: "Tu cuenta todavía está en revisión. Elige que le paguen al dueño." };
    }
    const id = await createReta({
      captain: { ...captain, phone10: phone },
      courtId: court.id,
      startsAt,
      totalCents: court.hourlyPriceCents,
      depositCents: court.depositCents,
      teamName: String(form.get("teamName") ?? ""),
      players: parseRoster(names, phones, emails),
      paymentMode,
      captainClabe: String(form.get("clabe") ?? "").trim() || captain.clabe || "",
    });
    redirect(`/app/retas/${id}/deposito`);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    return fail(error);
  }
}

export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "¿Cómo te llamas?" };
  const phoneRaw = String(form.get("phone") ?? "").trim();
  const phone = phoneRaw ? toPhone10(phoneRaw) : user.phone10;
  if (phoneRaw && !phone) return { error: "El celular tiene que ser de 10 dígitos." };
  const clabeRaw = String(form.get("clabe") ?? "").trim();
  let clabe = user.clabe;
  if (clabeRaw) {
    const tooLong = clabeLengthError(clabeRaw);
    if (tooLong) return { error: tooLong };
    const normalized = normalizeClabe(clabeRaw);
    if (!normalized) return { error: "Revisa la CLABE: 18 dígitos y el verificador." };
    clabe = normalized;
  }
  try {
    let codiStatus = user.codiStatus;
    if (clabe) {
      const account = await saveCaptainClabe(user.id, clabe, name, user);
      codiStatus = account.codiStatus;
    }
    const { withData } = await import("@/lib/data/store");
    await withData((data) => {
      const row = data.users.find((item) => item.id === user.id);
      if (!row) throw new AppError("No encontramos tu cuenta.");
      row.name = name;
      row.phone10 = phone;
      if (clabe) {
        row.clabe = clabe;
        row.codiStatus = codiStatus;
      }
    });
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    return fail(error);
  }
  redirect("/app/ajustes");
}

export async function savePhoneAction(form: FormData) {
  const user = await requireUser();
  const next = String(form.get("next") ?? "/app");
  const back = next.startsWith("/") ? next : "/app";
  const phone = toPhone10(String(form.get("phone") ?? ""));
  if (!phone) redirect(`${back}${back.includes("?") ? "&" : "?"}telefono=mal`);
  const { withData } = await import("@/lib/data/store");
  await withData((data) => {
    const row = data.users.find((item) => item.id === user.id);
    if (!row) throw new AppError("No encontramos tu cuenta.");
    row.phone10 = phone;
  });
  redirect(back);
}

export async function createCourtAction(_prev: FormState, form: FormData): Promise<FormState> {
  const owner = await requireRole("owner");
  try {
    const sport = String(form.get("sport") ?? "");
    const price = pesosInputToCents(String(form.get("price") ?? ""));
    if (!isSport(sport) || price === null || price <= 0) return { error: "Revisa el deporte y el precio por hora." };
    const id = await createCourt(owner, {
      name: String(form.get("name") ?? ""),
      venue: String(form.get("venue") ?? ""),
      sport,
      hourlyPriceCents: price,
      clabe: String(form.get("clabe") ?? ""),
    });
    redirect(`/app/canchas/${id}`);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    return fail(error);
  }
}

export async function simulateAction(form: FormData) {
  if (peyMode() !== "mock") await requireUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const next = String(form.get("next") ?? "/app");
  try {
    await simulatePayment(paymentId);
  } catch (error) {
    console.error(error);
  }
  redirect(next);
}

export async function generateQrAction(form: FormData) {
  if (peyMode() !== "mock") await requireUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const next = String(form.get("next") ?? "/app");
  const back = next.startsWith("/") ? next : "/app";
  try {
    await generatePaymentQr(paymentId);
  } catch (error) {
    console.error(error);
    redirect(`${back}${back.includes("?") ? "&" : "?"}codigo=mal`);
  }
  redirect(back);
}

function withNotice(next: string, notice: string) {
  const [path, query = ""] = next.split("?");
  const params = new URLSearchParams(query);
  params.set("aviso", notice);
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export async function retryAction(form: FormData) {
  if (peyMode() !== "mock") await requireUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const next = String(form.get("next") ?? "/app");
  const back = next.startsWith("/") ? next : "/app";
  let notice: string | null = null;
  try {
    const result = await resendCharge(paymentId);
    if (result === "still_open") notice = "vigente";
    else if (result === "resent") notice = "reenviada";
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : "";
    notice = /no está en CoDi|Banxico|registrad/i.test(message) ? "codi" : "mal";
  }
  redirect(notice ? withNotice(back, notice) : back);
}

export async function sendChargeAction(form: FormData) {
  if (peyMode() !== "mock") await requireUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const next = String(form.get("next") ?? "/app");
  const back = next.startsWith("/") ? next : "/app";
  let notice: string | null = null;
  try {
    await resendCharge(paymentId);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    console.error(error);
    const message = error instanceof Error ? error.message : "";
    notice = /no está en CoDi|Banxico|registrad/i.test(message) ? "codi" : "mal";
  }
  redirect(notice ? withNotice(`/pagar/${paymentId}`, notice) : back);
}

export async function cancelAction(form: FormData) {
  const user = await requireRole("captain");
  const reservationId = String(form.get("reservationId") ?? "");
  await cancelDraft(reservationId, user.id);
  redirect("/app/retas");
}

