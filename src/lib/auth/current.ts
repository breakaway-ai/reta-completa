import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dataMode, requireSupabaseAuth } from "@/lib/env";
import { readData } from "@/lib/data/store";
import type { Role, User } from "@/lib/domain/model";
import { visibleAccountEmail } from "./account";
import { readSessionToken, SESSION_COOKIE } from "./session";

export async function supabaseServer() {
  const { url, anonKey } = requireSupabaseAuth();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all) => {
        for (const { name, value, options } of all) cookieStore.set(name, value, options);
      },
    },
  });
}

export const currentUser = cache(async (): Promise<User | null> => {
  if (dataMode() === "mock") {
    const jar = await cookies();
    const id = await readSessionToken(jar.get(SESSION_COOKIE)?.value);
    if (!id) return null;
    const data = await readData();
    return data.users.find((user) => user.id === id) ?? null;
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const profile = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile.data) return null;
  const row = profile.data as Record<string, unknown>;
  return {
    id: String(row.id),
    role: row.role === "owner" ? "owner" : "captain",
    name: String(row.name ?? ""),
    email: visibleAccountEmail((row.email as string | null) ?? data.user.email ?? null),
    phone10: (row.phone10 as string | null) ?? null,
    passwordHash: null,
    passwordSalt: null,
    clabe: (row.clabe as string | null) ?? null,
    peyBankAccountId: (row.pey_bank_account_id as string | null) ?? null,
    codiStatus: row.codi_status === "active" || row.codi_status === "error" ? row.codi_status : "pending",
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
});

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/entrar");
  return user;
}

export async function requireRole(role: Role): Promise<User> {
  const user = await requireUser();
  if (user.role !== role) redirect(user.role === "owner" ? "/app/canchas" : "/app/retas");
  return user;
}
