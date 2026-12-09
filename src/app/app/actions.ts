"use server";

import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth/current";
import { cdmxInputToIso } from "@/lib/domain/concept";
import { pesosInputToCents } from "@/lib/domain/money";
import { paymentMode, peyMode } from "@/lib/env";
import { toPhone10 } from "@/lib/domain/phone";
import {
  AppError,
  cancelDraft,
  createCourt,
  createReta,
  isSport,
  markPayoutPaid,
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
  const captain = await requireRole("captain");
  try {
    const startsAt = cdmxInputToIso(String(form.get("startsAt") ?? ""));
    const totalCents = pesosInputToCents(String(form.get("total") ?? ""));
    const depositCents = pesosInputToCents(String(form.get("deposit") ?? ""));
    if (!startsAt || totalCents === null || depositCents === null) return { error: "Revisa la hora y los montos." };
    const names = form.getAll("playerName").map(String);
    const phones = form.getAll("playerPhone").map(String);
    const mode = form.get("paymentMode") === "direct" ? "direct" : "captain";
    const phone = toPhone10(String(form.get("captainPhone") ?? "")) ?? captain.phone10;
    if (!phone) return { error: "Necesitamos tu celular de 10 dígitos para el apartado." };
    const id = await createReta({
      captain: { ...captain, phone10: phone },
      courtId: String(form.get("courtId") ?? ""),
      startsAt,
      totalCents,
      depositCents,
      teamName: String(form.get("teamName") ?? ""),
      players: parseRoster(names, phones),
      paymentMode: mode,
      captainClabe: String(form.get("clabe") ?? ""),
    });
    redirect(`/app/retas/${id}/deposito`);
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error) throw error;
    return fail(error);
  }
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

export async function retryAction(form: FormData) {
  if (peyMode() !== "mock") await requireUser();
  const paymentId = String(form.get("paymentId") ?? "");
  const next = String(form.get("next") ?? "/app");
  try {
    await resendCharge(paymentId);
  } catch (error) {
    console.error(error);
  }
  redirect(next);
}

export async function payoutAction(form: FormData) {
  const user = await requireUser();
  const reservationId = String(form.get("reservationId") ?? "");
  await markPayoutPaid(reservationId, user.id);
  redirect(String(form.get("next") ?? `/app/retas/${reservationId}/resultado`));
}

export async function cancelAction(form: FormData) {
  const user = await requireRole("captain");
  const reservationId = String(form.get("reservationId") ?? "");
  await cancelDraft(reservationId, user.id);
  redirect("/app/retas");
}

export async function modeDefault() {
  return paymentMode();
}
