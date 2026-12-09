/** Internal auth mailbox for a phone account. Never render this string. */
const PHONE_AUTH_HOST = "phone.reta.completa";

export function phoneAuthEmail(phone10: string): string {
  return `cel.${phone10}@${PHONE_AUTH_HOST}`;
}

export function isPhoneAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith(`@${PHONE_AUTH_HOST}`);
}

/** Email that Supabase Auth accepts. A 10-digit phone maps to its internal mailbox. */
export function authEmailForLogin(login: string, phone10: string | null): string | null {
  const trimmed = login.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  if (phone10) return phoneAuthEmail(phone10);
  return null;
}

/** Profile email safe to show. Phone accounts have none. */
export function visibleAccountEmail(email: string | null | undefined): string | null {
  if (!email || isPhoneAuthEmail(email)) return null;
  return email;
}

export function signupFailure(result: string | null): string | null {
  if (result === "ok") return null;
  if (result === "duplicate") return "Ese correo o celular ya tiene cuenta.";
  if (result === "invalid") return "Revisa el nombre, el correo o celular y la contraseña.";
  return "No se pudo crear la cuenta. Revisa el correo o el celular.";
}
