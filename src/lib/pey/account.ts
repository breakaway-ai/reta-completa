import type { CodiStatus } from "@/lib/domain/model";

export type ClabeView = "none" | "pending" | "active" | "error";

/** A new or changed CLABE needs a pey registration. An unchanged, already registered one does not. */
export function needsClabeRegistration(input: {
  previousClabe: string | null;
  nextClabe: string;
  peyBankAccountId: string | null;
}): boolean {
  return input.nextClabe !== input.previousClabe || !input.peyBankAccountId;
}

export function mapCodiStatus(status: string): CodiStatus {
  if (status === "ACTIVE" || status === "active") return "active";
  if (status === "ERROR" || status === "error") return "error";
  return "pending";
}

/** Mock shows a saved CLABE as active. Live uses the stored pey status. */
export function clabeView(input: { clabe: string | null; codiStatus: CodiStatus; mock: boolean }): ClabeView {
  if (!input.clabe) return "none";
  if (input.mock) return "active";
  if (input.codiStatus === "active") return "active";
  if (input.codiStatus === "error") return "error";
  return "pending";
}

/** pey only sends this webhook when the account becomes ACTIVE. */
export function readBankAccountUpdate(payload: unknown): { bankAccountId: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;
  if (data.type !== "bank.account.updated" || data.codiStatus !== "ACTIVE") return null;
  if (typeof data.bankAccountId !== "string" || data.bankAccountId.length < 8) return null;
  return { bankAccountId: data.bankAccountId };
}
