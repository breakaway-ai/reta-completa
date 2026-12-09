import { formatMXN } from "@/lib/domain/money";
import { testMode } from "@/lib/env";
import { peyMode } from "@/lib/env";
import { retryAction, simulateAction } from "@/app/app/actions";
import type { Payment } from "@/lib/domain/model";

export function PayBox({ payment, next, title, detail }: { payment: Payment; next: string; title: string; detail: string }) {
  const test = testMode();
  return (
    <section className="card flex flex-col gap-4 p-5">
      <div>
        <h2 className="font-display text-3xl font-semibold">{title}</h2>
        <p className="mt-1 text-tinta-suave">{detail}</p>
      </div>
      <p className="font-display text-4xl font-semibold text-cancha-deep">{formatMXN(payment.amountCents)}</p>
      {test || payment.chargeCents !== payment.amountCents ? (
        <p className="rounded-xl border border-cancha bg-papel px-3 py-2 text-sm font-semibold text-cancha">
          En modo prueba el cargo que sale al banco es de {formatMXN(payment.chargeCents)}.
        </p>
      ) : null}
      <p className="text-sm text-tinta-suave">Concepto: {payment.concept}</p>
      {payment.qrImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt="Código para pagar desde la app del banco"
          className="w-56 rounded-2xl border border-line bg-papel p-2"
          src={`data:image/png;base64,${payment.qrImage}`}
        />
      ) : (
        <p className="text-sm text-tinta-suave">El código aparece en cuanto se genera el cobro.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {peyMode() === "mock" && payment.status !== "paid" && payment.status !== "covered" ? (
          <form action={simulateAction}>
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="next" value={next} />
            <button className="btn btn-primary">Simular pago</button>
          </form>
        ) : null}
        {payment.status === "pending" || payment.status === "expired" ? (
          <form action={retryAction}>
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="next" value={next} />
            <button className="btn btn-ghost">Reenviar cobro</button>
          </form>
        ) : null}
      </div>
    </section>
  );
}
