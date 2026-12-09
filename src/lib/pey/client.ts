import { outboundBankAccountId, requirePeyApiKey, peyMode } from "@/lib/env";
import { centsToPesos, pesosToCents } from "@/lib/domain/money";

const BASE_URL = "https://api.pey.mx";
const TIMEOUT_MS = 15_000;

/** Shortest expiration pey accepts, in seconds. */
export const CHARGE_TTL_SECONDS = 360;

export class PeyError extends Error {
  readonly status: number;
  readonly type: string;
  readonly requestId: string | null;

  constructor(status: number, type: string, message: string, requestId: string | null = null) {
    super(message);
    this.name = "PeyError";
    this.status = status;
    this.type = type;
    this.requestId = requestId;
  }
}

function logPeyFailure(method: string, path: string, status: number, type: string, message: string, body?: unknown) {
  const sent =
    body && typeof body === "object"
      ? {
          ...body,
          phoneNumber:
            "phoneNumber" in body && typeof (body as { phoneNumber?: unknown }).phoneNumber === "string"
              ? `***${(body as { phoneNumber: string }).phoneNumber.slice(-4)}`
              : undefined,
          clabe: "clabe" in body ? "[redactada]" : undefined,
        }
      : undefined;
  const safe = message.replace(/Bearer\s+\S+/gi, "Bearer [redactado]").replace(/whsec_\S+/g, "whsec_[redactado]");
  console.error(`[pey] ${method} ${path} falló ${status} ${type}: ${safe}`, sent ?? "");
}

type Fetcher = typeof fetch;
let fetcher: Fetcher = fetch;

export function setPeyFetcher(next: Fetcher | null) {
  fetcher = next ?? fetch;
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetcher(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${requirePeyApiKey()}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    const error = (json as { error?: { type?: unknown; message?: unknown; requestId?: unknown } } | undefined)?.error;
    const type = typeof error?.type === "string" ? error.type : "UNKNOWN";
    const message = typeof error?.message === "string" ? error.message : `pey respondió ${res.status}`;
    const requestId = typeof error?.requestId === "string" ? error.requestId : null;
    logPeyFailure(method, path, res.status, type, message, body);
    throw new PeyError(res.status, type, message, requestId);
  }
  if (json === undefined) {
    throw new PeyError(res.status, "INVALID_RESPONSE", "pey devolvió una respuesta que no es JSON");
  }
  return json as T;
}

export type ChargeParams = {
  amountCents: number;
  concept: string;
  numRef: string;
  metadata: Record<string, string>;
  bankAccountId?: string;
};

export const MOCK_QR_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export async function createPush(
  params: ChargeParams & { phone10: string },
): Promise<{ transactionId: string; codiId: string }> {
  if (peyMode() === "mock") {
    const transactionId = `mock_pn_${crypto.randomUUID()}`;
    return { transactionId, codiId: transactionId };
  }
  const bankAccountId = outboundBankAccountId(params.bankAccountId);
  const res = await request<{ transactionId: string; codiId: string }>("POST", "/codi/pn", {
    amount: centsToPesos(params.amountCents),
    phoneNumber: params.phone10,
    concept: params.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: params.numRef,
    metadata: params.metadata,
    ...(bankAccountId ? { bankAccountId } : {}),
  });
  return { transactionId: res.transactionId, codiId: res.codiId };
}

export async function createQr(
  params: ChargeParams,
): Promise<{ qrId: string; qrString: string; qrImageBase64: string | null }> {
  if (peyMode() === "mock") {
    const qrId = `mock_qr_${crypto.randomUUID()}`;
    return {
      qrId,
      qrString: JSON.stringify({
        TYP: 20,
        v: { DEV: "00000161803561234521" },
        ic: { IDC: "reta-mock", SER: 1, ENC: qrId },
        CRY: "mock-reta-completa",
      }),
      qrImageBase64: MOCK_QR_PNG_BASE64,
    };
  }
  const bankAccountId = outboundBankAccountId(params.bankAccountId);
  const res = await request<{ id: string; qrString: string; qrImage?: string | null }>("POST", "/codi/qr", {
    amount: centsToPesos(params.amountCents),
    concept: params.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: params.numRef,
    generateImage: true,
    metadata: params.metadata,
    ...(bankAccountId ? { bankAccountId } : {}),
  });
  return { qrId: res.id, qrString: res.qrString, qrImageBase64: res.qrImage ?? null };
}

export type PeyTransaction = {
  id: string;
  status: "PENDING" | "PAID";
  amountCents: number;
  payerClabe: string | null;
  trackingKey: string | null;
  datePaid: string | null;
};

function mapTransaction(raw: {
  id: string;
  status: "PENDING" | "PAID";
  amount: number;
  datePaid?: number;
  metadata?: { clabe?: unknown; trackingKey?: unknown };
}): PeyTransaction {
  const clabe = raw.metadata?.clabe;
  const trackingKey = raw.metadata?.trackingKey;
  return {
    id: raw.id,
    status: raw.status,
    amountCents: pesosToCents(raw.amount),
    payerClabe: typeof clabe === "string" ? clabe : null,
    trackingKey: typeof trackingKey === "string" ? trackingKey : null,
    datePaid: typeof raw.datePaid === "number" ? new Date(raw.datePaid * 1000).toISOString() : null,
  };
}

export async function getTransaction(id: string): Promise<PeyTransaction> {
  if (peyMode() === "mock" || id.startsWith("mock_")) {
    return { id, status: "PENDING", amountCents: 0, payerClabe: null, trackingKey: null, datePaid: null };
  }
  const res = await request<Parameters<typeof mapTransaction>[0]>("GET", `/transaction/${encodeURIComponent(id)}`);
  return mapTransaction(res);
}

/** Transactions created by a CoDi QR. A QR id is not itself a transaction id. */
export async function getQrTransactions(qrId: string): Promise<PeyTransaction[]> {
  if (peyMode() === "mock" || qrId.startsWith("mock_")) return [];
  const res = await request<{ items?: Parameters<typeof mapTransaction>[0][] }>(
    "GET",
    `/transaction/codi/qr/${encodeURIComponent(qrId)}`,
  );
  return (res.items ?? []).map((item) => mapTransaction(item));
}

export type RegisteredAccount = {
  id: string;
  codiStatus: "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR";
  errorMessage?: string;
};

export async function registerBankAccount(input: {
  alias: string;
  name: string;
  clabe: string;
}): Promise<RegisteredAccount> {
  if (peyMode() === "mock") {
    return { id: `mock_ba_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, codiStatus: "ACTIVE" };
  }
  return request<RegisteredAccount>("POST", "/bank-account", {
    alias: input.alias,
    name: input.name,
    clabe: input.clabe,
    entity: "PERSON",
  });
}

export async function getBankAccount(id: string): Promise<RegisteredAccount> {
  if (peyMode() === "mock" || id.startsWith("mock_")) return { id, codiStatus: "ACTIVE" };
  const res = await request<RegisteredAccount>("GET", `/bank-account/${encodeURIComponent(id)}`);
  return { id: res.id, codiStatus: res.codiStatus, errorMessage: res.errorMessage };
}
