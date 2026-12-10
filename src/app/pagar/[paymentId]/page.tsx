import Link from "next/link";
import { notFound } from "next/navigation";
import { savePhoneAction } from "@/app/app/actions";
import { currentUser } from "@/lib/auth/current";
import { PayBox } from "@/components/pay-box";
import { LiveRefresh } from "@/components/live";
import { BackLink } from "@/components/back-link";
import { LostReservation } from "@/components/taken-court";
import { canSeeReservation, reservationBundle, snapshot } from "@/lib/service/read";
import { prepareReservation } from "@/lib/service/flow";

export default async function PlayerPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ paymentId: string }>;
  searchParams: Promise<{ telefono?: string; codigo?: string; aviso?: string }>;
}) {
  const { paymentId } = await params;
  const query = await searchParams;
  const user = await currentUser();
  const data = await snapshot();
  const payment = data.payments.find((item) => item.id === paymentId);
  if (!payment || payment.kind !== "share") notFound();
  await prepareReservation(payment.reservationId);
  const fresh = await snapshot();
  const bundle = reservationBundle(fresh, payment.reservationId);
  const current = fresh.payments.find((item) => item.id === paymentId);
  const player = fresh.players.find((item) => item.id === payment.playerId);
  if (!bundle || !current || !player) notFound();
  const next = `/pagar/${paymentId}`;
  const backHref = user && canSeeReservation(user, fresh, payment.reservationId) ? `/app/retas/${payment.reservationId}` : null;
  const lost =
    bundle.reservation.status === "failed" ||
    (bundle.reservation.status === "claimed" &&
      !!bundle.reservation.claimExpiresAt &&
      bundle.reservation.claimExpiresAt <= new Date().toISOString());
  const unpaid = current.status !== "paid" && current.status !== "covered";
  return (
    <div className="flex flex-1 flex-col bg-papel">
      <header className="border-b border-line bg-cancha text-papel">
        <div className="mx-auto max-w-xl px-4 py-3">
          <Link href="/app" className="font-display text-2xl font-semibold">Reta Completa</Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-8 pb-28">
        <LiveRefresh href={next} />
        <BackLink href={backHref} />
        <p className="text-sm font-extrabold text-cancha">Tu parte</p>
        <h1 className="font-display text-4xl font-semibold text-tinta">{player.name}</h1>
        {user && !user.phone10 && current.status !== "paid" ? (
          <form action={savePhoneAction} className="card flex flex-col gap-3 p-5">
            <h2 className="font-display text-2xl font-semibold text-tinta">¿Cuál es tu cel?</h2>
            <p className="text-tinta">Lo guardamos en tu cuenta y no te lo volvemos a pedir. El cobro de CoDi sigue yendo al celular de la reta.</p>
            <input type="hidden" name="next" value={next} />
            <input className="field" name="phone" required inputMode="numeric" autoComplete="tel" placeholder="10 dígitos" />
            {query.telefono === "mal" ? <p className="font-semibold text-tinta">Tiene que ser de 10 dígitos.</p> : null}
            <button className="btn btn-primary btn-lg w-full">Guardar y seguir</button>
          </form>
        ) : lost && unpaid ? (
          <LostReservation detail="Se acabó la hora y esta parte no cayó. La cancha quedó libre." />
        ) : (
          <PayBox
            payment={current}
            next={next}
            title={current.status === "paid" ? "Listo, tu parte ya cayó" : `Tu parte, ${player.name}`}
            detail="Paga con el código del banco. No necesitas otra cuenta."
            qrError={query.codigo === "mal"}
            notice={query.aviso}
          />
        )}
      </main>
    </div>
  );
}
