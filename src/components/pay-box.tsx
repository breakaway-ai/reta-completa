import { SubmitButton } from "@/components/submit-button";
import { formatMXN } from "@/lib/domain/money";
import { testMode } from "@/lib/env";
import { peyMode } from "@/lib/env";
import { generateQrAction, retryAction, simulateAction } from "@/app/app/actions";
import { paymentHint, qrStillShown } from "@/lib/service/flow";
import type { Payment } from "@/lib/domain/model";

const RESEND_NOTICE: Record<string, string> = {
  vigente: "La notificación sigue activa. Caduca a los 6 minutos. Cuando caduque, reenvíala, o paga con el código.",
  reenviada: "Listo. Volvimos a mandar la notificación.",
  codi: "No pudimos mandar la notificación. Ese celular no está en CoDi.",
  mal: "No pudimos reenviar la notificación. Intenta otra vez.",
};

export function PayBox({
  payment,
  next,
  title,
  detail,
  qrError = false,
  centered = false,
  notice,
}: {
  payment: Payment;
  next: string;
  title: string;
  detail: string;
  qrError?: boolean;
  centered?: boolean;
  notice?: string | null;
}) {
  const test = testMode();
  const now = new Date().toISOString();
  const hint = paymentHint(payment, now);
  const showQr = qrStillShown(payment, now);
  const unpaid = payment.status !== "paid" && payment.status !== "covered" && payment.status !== "refund_due";
  const resendNote = notice ? RESEND_NOTICE[notice] : undefined;
  return (
    <section className={`card flex w-full flex-col gap-4 p-5 ${centered ? "items-center text-center" : ""}`}>
      <div>
        <h2 className="font-display text-3xl font-semibold">{title}</h2>
        <p className="mt-1 text-tinta-suave">{detail}</p>
      </div>
      <p className="font-display text-4xl font-semibold text-cancha-deep">{formatMXN(payment.amountCents)}</p>
      {test || payment.chargeCents !== payment.amountCents ? (
        <p className="rounded-xl border border-cancha bg-papel px-3 py-2 text-sm font-semibold text-cancha">
          Es prueba del hackatón: al banco le pedimos {formatMXN(payment.chargeCents)}. Va a una cuenta de demostración;
          no se devuelve solo.
        </p>
      ) : null}
      <p className="text-sm text-tinta-suave">Concepto: {payment.concept}</p>
      {showQr && payment.qrImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt="Código para pagar desde la app del banco"
          className="w-56 rounded-2xl border border-line bg-papel p-2"
          src={`data:image/png;base64,${payment.qrImage}`}
        />
      ) : hint && !resendNote ? (
        <p className="rounded-2xl border-2 border-cancha bg-papel px-3 py-3 font-bold text-tinta">{hint}</p>
      ) : null}
      {resendNote ? <p className="rounded-2xl border-2 border-cancha bg-papel px-3 py-3 font-bold text-tinta">{resendNote}</p> : null}
      {qrError ? <p className="font-bold text-tinta">No se pudo generar el código. Intenta otra vez.</p> : null}
      <div className="flex w-full flex-col gap-3">
        {unpaid && !showQr ? (
          <form action={generateQrAction} className="w-full">
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="next" value={next} />
            <SubmitButton pendingLabel="Generando…" className="btn btn-primary btn-pop btn-lg w-full">Generar código</SubmitButton>
          </form>
        ) : null}
        {peyMode() === "mock" && unpaid ? (
          <form action={simulateAction} className="w-full">
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="next" value={next} />
            <SubmitButton pendingLabel="Cobrando…" className="btn btn-primary btn-pop btn-lg w-full">Simular que ya cayó</SubmitButton>
          </form>
        ) : null}
        {unpaid ? (
          <form action={retryAction} className="w-full">
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="next" value={next} />
            <SubmitButton pendingLabel="Reenviando…" className="btn btn-sol btn-pop-line btn-lg w-full">Reenviar notificación</SubmitButton>
          </form>
        ) : null}
      </div>
    </section>
  );
}
