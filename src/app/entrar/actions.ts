"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPassword } from "@/lib/auth/passwords";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { supabaseServer } from "@/lib/auth/current";
import { withData } from "@/lib/data/store";
import { dataMode } from "@/lib/env";
import type { Role } from "@/lib/domain/model";
import { toPhone10 } from "@/lib/domain/phone";

export type AuthState = { error?: string; notice?: string };

function roleOf(value: FormDataEntryValue | null): Role {
  return value === "owner" ? "owner" : "captain";
}

function home(role: Role) {
  return role === "owner" ? "/app/canchas" : "/app/retas";
}

async function setMockSession(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const login = String(form.get("login") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!login || password.length < 6) return { error: "Revisa el correo o celular y la contraseña." };
  const phone = toPhone10(login);
  if (dataMode() === "mock") {
    const user = await withData((data) =>
      data.users.find((item) => item.email?.toLowerCase() === login.toLowerCase() || (phone && item.phone10 === phone)) ?? null,
    );
    if (!user?.passwordHash || !user.passwordSalt || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return { error: "Esa cuenta no coincide." };
    }
    await setMockSession(user.id);
    redirect(home(user.role));
  }
  const supabase = await supabaseServer();
  const credentials = login.includes("@")
    ? { email: login, password }
    : phone
      ? { phone: `+52${phone}`, password }
      : null;
  if (!credentials) return { error: "Escribe un correo o un celular de 10 dígitos." };
  const { data, error } = await supabase.auth.signInWithPassword(credentials);
  if (error || !data.user) return { error: "No pudimos entrar. Revisa el correo o el celular y la contraseña." };
  const profile = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  redirect(home(profile.data?.role === "owner" ? "owner" : "captain"));
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const name = String(form.get("name") ?? "").trim();
  const login = String(form.get("login") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = roleOf(form.get("role"));
  if (name.length < 2) return { error: "¿Cómo te llamas?" };
  if (password.length < 6) return { error: "La contraseña necesita al menos 6 caracteres." };
  const phone = toPhone10(login);
  const email = login.includes("@") ? login.toLowerCase() : null;
  if (!email && !phone) return { error: "Usa un correo o un celular de 10 dígitos." };

  if (dataMode() === "mock") {
    const passwordParts = hashPassword(password);
    const id = crypto.randomUUID();
    const taken = await withData((data) => {
      const exists = data.users.some((user) => user.email === email || (phone && user.phone10 === phone));
      if (exists) return true;
      data.users.push({
        id,
        role,
        name,
        email,
        phone10: phone,
        passwordHash: passwordParts.hash,
        passwordSalt: passwordParts.salt,
        clabe: null,
        peyBankAccountId: null,
        codiStatus: "pending",
        createdAt: new Date().toISOString(),
      });
      return false;
    });
    if (taken) return { error: "Ese correo o celular ya tiene cuenta." };
    await setMockSession(id);
    redirect(home(role));
  }

  const created = await createConfirmedUser({ name, role, email, phone, password });
  if (created.error) return { error: created.error };
  const supabase = await supabaseServer();
  const credentials = email ? { email, password } : { phone: `+52${phone}`, password };
  const { data, error } = await supabase.auth.signInWithPassword(credentials);
  if (error || !data.user) {
    console.error("[auth] la cuenta se creó pero no se pudo abrir la sesión", error?.message);
    return { error: "La cuenta quedó creada, pero no pudimos entrar. Intenta de nuevo." };
  }
  redirect(home(role));
}

function isDuplicateAccount(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();
  return (
    code.includes("exists") ||
    message.includes("already") ||
    message.includes("registered") ||
    message.includes("duplicate")
  );
}

async function createConfirmedUser(input: {
  name: string;
  role: Role;
  email: string | null;
  phone: string | null;
  password: string;
}): Promise<{ error?: string }> {
  let admin;
  try {
    const { adminDb } = await import("@/lib/data/remote");
    admin = adminDb();
  } catch (error) {
    console.error(
      "[auth] Falta SUPABASE_SERVICE_ROLE_KEY. Sin esa llave no se puede crear la cuenta sin SMS ni sin confirmar el correo.",
      error instanceof Error ? error.message : error,
    );
    return { error: "No se pudo crear la cuenta. Falta la llave de servicio en el servidor." };
  }
  const metadata = { name: input.name, role: input.role, phone10: input.phone ?? "" };
  const { data, error } = input.email
    ? await admin.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: metadata,
      })
    : await admin.auth.admin.createUser({
        phone: `+52${input.phone}`,
        password: input.password,
        phone_confirm: true,
        user_metadata: metadata,
      });
  if (error || !data.user) {
    if (isDuplicateAccount(error)) return { error: "Ese correo o celular ya tiene cuenta." };
    console.error("[auth] createUser rechazó el alta", error?.message ?? error);
    return { error: "No se pudo crear la cuenta. Revisa el correo o el celular." };
  }
  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: data.user.id,
      role: input.role,
      name: input.name,
      email: input.email,
      phone10: input.phone,
    },
    { onConflict: "id" },
  );
  if (profileError) {
    console.error("[auth] no se pudo guardar el perfil", profileError.message);
    return { error: "La cuenta se creó, pero no quedó el perfil. Intenta entrar." };
  }
  return {};
}

export async function signOut() {
  if (dataMode() === "mock") {
    const jar = await cookies();
    jar.delete(SESSION_COOKIE);
  } else {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}
