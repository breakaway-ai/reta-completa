export type DataMode = "mock" | "supabase";
export type PeyMode = "live" | "mock";
export type PaymentMode = "captain" | "direct";

function present(key: string): string | undefined {
  const value = process.env[key];
  return value && value.length > 0 ? value : undefined;
}

export function dataMode(): DataMode {
  return present("DATA_MODE") === "supabase" ? "supabase" : "mock";
}

export function peyMode(): PeyMode {
  return present("PEY_MODE") === "live" ? "live" : "mock";
}

/** Product default: the captain collects shares and pays the owner once. */
export function paymentMode(): PaymentMode {
  return present("PAYMENT_MODE") === "direct" ? "direct" : "captain";
}

/** $0.01 on every charge, real or simulated, plus the on-screen badge. */
export function testMode(): boolean {
  const value = present("TEST_MODE")?.toLowerCase();
  return value === "1" || value === "on" || value === "true";
}

export function sessionSecret(): string {
  return present("SESSION_SECRET") ?? "dev-only-reta-completa-session";
}

export function appUrl(): string {
  const configured = present("APP_URL")?.replace(/\/$/, "");
  if (configured && !configured.includes("localhost")) return configured;
  const vercel = present("VERCEL_PROJECT_PRODUCTION_URL") ?? present("VERCEL_URL");
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "")}`;
  return configured ?? "http://localhost:3000";
}

export function claimWindowSeconds(): number {
  const raw = present("CLAIM_WINDOW_SECONDS");
  if (!raw) return 3600;
  const seconds = Number(raw);
  if (!Number.isInteger(seconds) || seconds < 60) {
    throw new Error("CLAIM_WINDOW_SECONDS tiene que ser un entero de al menos 60.");
  }
  return seconds;
}

export function defaultDepositCents(): number {
  const raw = present("DEFAULT_DEPOSIT_CENTS");
  if (!raw) return 20_000;
  const cents = Number(raw);
  if (!Number.isInteger(cents) || cents <= 0) {
    throw new Error("DEFAULT_DEPOSIT_CENTS tiene que ser un entero de centavos mayor a cero.");
  }
  return cents;
}

/** Centavos that travel to the bank when test mode is off. Unset means the real amount. */
export function demoChargeCents(): number | null {
  const raw = present("DEMO_CHARGE_CENTS");
  if (!raw) return null;
  const cents = Number(raw);
  if (!Number.isInteger(cents) || cents <= 0) {
    throw new Error("DEMO_CHARGE_CENTS tiene que ser un entero de centavos mayor a cero.");
  }
  return cents;
}

/** What the bank is asked to charge. Test mode always wins with one centavo. */
export function chargeAmountCents(socialCents: number): number {
  if (testMode()) return 1;
  return demoChargeCents() ?? socialCents;
}

/** Pey bank account that receives every live charge while the demo account is set. */
export function demoBankAccountId(): string | null {
  return present("PEY_DEMO_BANK_ACCOUNT_ID") ?? null;
}

/** Live charges may proceed when the court or captain account is not active yet. */
export function accountCanReceive(codiStatus: string): boolean {
  if (demoBankAccountId()) return true;
  return codiStatus === "active";
}

/** Destination sent to pey. The demo account replaces any stored id. */
export function outboundBankAccountId(stored?: string | null): string | undefined {
  const demo = demoBankAccountId();
  if (demo) return demo;
  return stored && stored.length > 0 ? stored : undefined;
}

export function requirePeyApiKey(): string {
  const key = present("PEY_API_KEY");
  if (!key) throw new Error("Falta PEY_API_KEY.");
  return key;
}

const MOCK_WEBHOOK_SECRET = "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==";

export function requirePeyWebhookSecret(): string {
  const secret = present("PEY_WEBHOOK_SECRET");
  if (secret) return secret;
  if (peyMode() === "mock") return MOCK_WEBHOOK_SECRET;
  throw new Error("Falta PEY_WEBHOOK_SECRET.");
}

export function requireSupabaseAuth() {
  const url = present("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = present("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return { url, anonKey };
}

export function hasServiceRole(): boolean {
  return present("SUPABASE_SERVICE_ROLE_KEY") !== undefined;
}

export function requireSupabase() {
  const { url, anonKey } = requireSupabaseAuth();
  const serviceRoleKey = present("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceRoleKey) {
    throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY.");
  }
  return { url, anonKey, serviceRoleKey };
}

export function cronAuthorized(header: string | null): boolean {
  const secret = present("CRON_SECRET");
  if (!secret) return process.env.NODE_ENV !== "production";
  return header === `Bearer ${secret}`;
}
