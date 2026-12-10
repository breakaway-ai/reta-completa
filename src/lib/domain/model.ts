export type Role = "captain" | "owner";
export type Sport = "futbol" | "padel" | "tenis" | "basquet";
export type PayMode = "captain" | "direct";
export type RetaStatus = "draft" | "claimed" | "confirmed" | "failed" | "cancelled";
export type PayStatus = "pending" | "sent" | "paid" | "covered" | "expired" | "refund_due";
export type PayKind = "deposit" | "share" | "settlement";
export type Payee = "owner" | "captain";
export type PayoutStatus = "pending" | "paid" | "not_required";
export type CodiStatus = "pending" | "active" | "error";

export const SPORT_LABEL: Record<Sport, string> = {
  futbol: "Fútbol",
  padel: "Pádel",
  tenis: "Tenis",
  basquet: "Básquet",
};

export const STATUS_LABEL: Record<RetaStatus, string> = {
  draft: "Borrador",
  claimed: "Hora tomada",
  confirmed: "Lista",
  failed: "No se armó",
  cancelled: "Cancelada",
};

export type User = {
  id: string;
  role: Role;
  name: string;
  email: string | null;
  phone10: string | null;
  passwordHash: string | null;
  passwordSalt: string | null;
  clabe: string | null;
  peyBankAccountId: string | null;
  codiStatus: CodiStatus;
  createdAt: string;
};

export type Player = {
  id: string;
  name: string;
  phone10: string;
  email: string | null;
  createdBy: string;
  createdAt: string;
};

export type Team = {
  id: string;
  name: string;
  captainId: string;
  createdAt: string;
};

export type Member = { teamId: string; playerId: string };

export type Court = {
  id: string;
  ownerId: string;
  name: string;
  venue: string;
  sport: Sport;
  /** Texto corto en la tarjeta, por ejemplo FUT 7. Si falta, se usa el deporte. */
  label: string | null;
  hourlyPriceCents: number;
  /** Apartado sugerido para esta cancha, en centavos. */
  depositCents: number | null;
  /** Horario de muestra, por ejemplo los próximos 7 días. */
  availability: string | null;
  /** Primera hora del día en que se puede apartar, hora local de CDMX. */
  opensHour: number;
  /** Hora en que ya no se abre un turno nuevo. */
  closesHour: number;
  clabe: string;
  peyBankAccountId: string | null;
  codiStatus: CodiStatus;
  active: boolean;
  createdAt: string;
};

export type Reservation = {
  id: string;
  teamId: string;
  courtId: string;
  captainId: string;
  startsAt: string;
  endsAt: string;
  totalCents: number;
  depositCents: number;
  playerCount: number;
  paymentMode: PayMode;
  status: RetaStatus;
  claimExpiresAt: string | null;
  claimedAt: string | null;
  confirmedAt: string | null;
  failedAt: string | null;
  sharesIssuedAt: string | null;
  createdAt: string;
};

export type Payment = {
  id: string;
  reservationId: string;
  playerId: string | null;
  kind: PayKind;
  amountCents: number;
  chargeCents: number;
  status: PayStatus;
  payee: Payee;
  numRef: string;
  concept: string;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  qrString: string | null;
  qrImage: string | null;
  bankAccountId: string | null;
  payerClabe: string | null;
  trackingKey: string | null;
  /** Stored for the refund file. Never used to order or to tell two payments apart. */
  datePaid: string | null;
  chargeExpiresAt: string | null;
  attempt: number;
  createdAt: string;
};

export type Attempt = {
  id: string;
  paymentId: string;
  transactionId: string | null;
  qrId: string | null;
  numRef: string;
  expiresAt: string | null;
  createdAt: string;
};

export type Penalty = {
  id: string;
  reservationId: string;
  amountCents: number;
  createdAt: string;
};

export type Payout = {
  id: string;
  reservationId: string;
  amountCents: number;
  reference: string;
  payeeClabe: string;
  status: PayoutStatus;
  createdAt: string;
  paidAt: string | null;
};

export type WebEvent = {
  webhookId: string;
  transactionId: string | null;
  type: string;
  note: string | null;
  createdAt: string;
};

export type Applied = { transactionId: string; paymentId: string | null };

export type Notice = {
  id: string;
  reservationId: string;
  kind: string;
  audience: "captain" | "player" | "owner";
  phone10: string | null;
  channel: "in_app" | "whatsapp";
  body: string;
  createdAt: string;
};

export type Data = {
  users: User[];
  players: Player[];
  teams: Team[];
  members: Member[];
  courts: Court[];
  reservations: Reservation[];
  payments: Payment[];
  attempts: Attempt[];
  penalties: Penalty[];
  payouts: Payout[];
  events: WebEvent[];
  applied: Applied[];
  notices: Notice[];
};

export type IncomingPayment = {
  webhookId: string;
  type: string;
  transactionId?: string;
  codiQrId?: string;
  paymentId?: string;
  amountCents?: number;
  payerClabe?: string | null;
  trackingKey?: string | null;
  datePaid?: string | null;
};

export type FlowResult =
  | "paid"
  | "deposit_claimed"
  | "confirmed"
  | "duplicate"
  | "extra_payment"
  | "unknown_charge"
  | "amount_mismatch"
  | "ignored"
  | "late_refund"
  | "settlement_paid";

export function emptyData(): Data {
  return {
    users: [],
    players: [],
    teams: [],
    members: [],
    courts: [],
    reservations: [],
    payments: [],
    attempts: [],
    penalties: [],
    payouts: [],
    events: [],
    applied: [],
    notices: [],
  };
}
