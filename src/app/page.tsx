import Link from "next/link";
import { LandingMotion, LiftCard } from "./_landing/animations";
import { MOTION_BOOT } from "./_landing/boot";
import { SceneFutbol, ScenePadel, ScenePhone } from "./_landing/scenes";

export const metadata = {
  title: "Reta Completa — la cancha se aparta cuando el equipo paga",
  description: "Arma la reta, aparta con un depósito y confirma la hora cuando cada quien pone su parte.",
};

const STEPS = [
  {
    title: "El capitán elige cancha y equipo",
    text: "Pone la hora, el costo, el apartado y el nombre y celular de cada jugador.",
  },
  {
    title: "El apartado le llega al dueño",
    text: "El capitán paga el depósito desde la app de su banco. Con eso la cancha queda tomada una hora.",
  },
  {
    title: "Cada quien paga su parte",
    text: "Les llega un cobro con el nombre de la reta. Si no aparece, hay un código para pagar.",
  },
  {
    title: "La reta se confirma sola",
    text: "Al caer el último pago, la hora queda firme y el capitán hace un solo pago al dueño, con el nombre del equipo.",
  },
];

export default function Landing() {
  return (
    <main className="flex flex-1 flex-col">
      <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      <LandingMotion>
        <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-crema/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
            <Link href="/" className="font-display text-2xl font-semibold tracking-tight text-cancha-deep">
              Reta Completa
            </Link>
            <div className="flex items-center gap-1">
              <Link href="/entrar" className="btn btn-ghost">
                Entrar
              </Link>
              <Link href="/entrar?alta=1" className="btn btn-primary">
                Crear cuenta
              </Link>
            </div>
          </div>
        </header>
        <div className="h-16" />
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-5 py-10 md:px-8">
          <section className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p data-hero className="text-sm font-extrabold tracking-wide text-cancha uppercase">
                Fútbol, pádel, tenis, básquet
              </p>
              <h1 data-hero className="font-display text-hero mt-3 max-w-[14ch] font-semibold tracking-tight text-cancha-deep">
                La cancha se aparta cuando el equipo paga.
              </h1>
              <p data-hero className="mt-4 max-w-[46ch] text-lg leading-relaxed text-tinta-suave">
                El capitán deja un apartado, cada jugador pone su parte desde el banco y, si se junta el equipo, la hora
                queda confirmada. Si no, la cancha se libera.
              </p>
              <div data-hero className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href="/entrar?alta=1&rol=captain" className="btn btn-primary btn-lg">
                  Armar una reta
                </Link>
                <Link href="/entrar?alta=1&rol=owner" className="btn btn-sol btn-lg">
                  Soy dueño de cancha
                </Link>
              </div>
            </div>
            <div data-hero-card className="lg:col-span-5">
              <ScenePhone />
            </div>
          </section>

          <section className="grid gap-5 md:grid-cols-3">
            {[
              { title: "Fútbol", text: "La hora se sostiene con el equipo, no con un mensaje de «va».", Scene: SceneFutbol },
              { title: "Pádel", text: "Mismo flujo para la cancha de cristal: apartado, partes y confirmación.", Scene: ScenePadel },
              { title: "Desde el celular", text: "Quien juega no crea cuenta. Le llega el cobro y paga en su banco.", Scene: ScenePhone },
            ].map(({ title, text, Scene }) => (
              <LiftCard data-reveal key={title} className="card overflow-hidden">
                <Scene />
                <div className="p-5">
                  <h2 className="font-display text-2xl font-semibold text-cancha-deep">{title}</h2>
                  <p className="mt-2 text-tinta-suave">{text}</p>
                </div>
              </LiftCard>
            ))}
          </section>

          <section className="grid gap-10 lg:grid-cols-2">
            <div data-reveal>
              <p className="font-extrabold text-cancha">Cómo se arma</p>
              <h2 className="font-display text-section mt-2 font-semibold text-cancha-deep">De la idea a la hora confirmada</h2>
            </div>
            <ol>
              {STEPS.map((step, index) => (
                <li data-step key={step.title} className="relative grid grid-cols-[3rem_1fr] gap-4 pb-8 last:pb-0">
                  {index < STEPS.length - 1 ? (
                    <span data-step-line aria-hidden className="absolute top-12 bottom-2 left-6 w-0.5 -translate-x-1/2 bg-line" />
                  ) : null}
                  <span className="flex size-12 items-center justify-center rounded-full bg-cancha font-display text-xl text-white">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-semibold">{step.title}</h3>
                    <p className="mt-1 text-tinta-suave">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section data-reveal className="card grid gap-6 p-6 md:grid-cols-2 md:p-10">
            <div>
              <h2 className="font-display text-section font-semibold text-cancha-deep">El dinero no se queda aquí</h2>
              <p className="mt-3 text-tinta-suave">
                El apartado entra directo a la cuenta del dueño. En el modo del capitán, las partes le llegan a él y al
                final hace una sola transferencia con el nombre del equipo. También puedes cobrar cada parte directo al
                dueño.
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              <li className="rounded-2xl bg-menta px-4 py-3 font-semibold text-cancha-deep">Modo capitán, el de siempre</li>
              <li className="rounded-2xl bg-crema px-4 py-3 text-tinta-suave">Modo directo, si el dueño quiere recibir cada parte</li>
              <li className="rounded-2xl bg-crema px-4 py-3 text-tinta-suave">Si la hora se vence, el apartado se queda como pena y lo ya pagado queda para reembolso</li>
            </ul>
          </section>

          <section className="pb-16">
            <div data-reveal className="rounded-[2rem] bg-cancha-deep px-6 py-10 text-crema md:px-10">
              <h2 className="font-display text-section font-semibold">¿Juegan hoy?</h2>
              <p className="mt-3 max-w-xl text-crema/80">Crea tu cuenta de capitán o de dueño. En local puedes probar todo el flujo sin mover dinero de verdad.</p>
              <Link href="/entrar?alta=1" className="btn btn-sol btn-lg mt-6">
                Empezar
              </Link>
            </div>
          </section>
        </div>
      </LandingMotion>
    </main>
  );
}
