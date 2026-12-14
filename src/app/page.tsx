import Link from "next/link";
import { Emoji } from "@/components/emoji";
import { LandingMotion } from "./_landing/animations";
import { MOTION_BOOT } from "./_landing/boot";
import { CastLoop } from "./_landing/cast";
import { SplitDemo } from "./_landing/demo";
import { HackathonNoticeBanner } from "@/components/hackathon-notice";
import { LandingHeader } from "./_landing/header";

export const metadata = {
  title: "Reta Completa — la cancha se aparta cuando el equipo paga",
  description: "Arma un partido de pádel o fútbol y parte el pago de la cancha. Nadie persigue a sus amigos.",
};

export default function Landing() {
  return (
    <main className="flex flex-1 flex-col">
      <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      <LandingMotion>
        <LandingHeader />

        <section id="cancha" className="relative overflow-hidden bg-pitch text-crema">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(to right, color-mix(in srgb, var(--token-papel) 22%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--token-papel) 16%, transparent) 1px, transparent 1px)",
              backgroundSize: "42px 42px",
            }}
          />
          <div aria-hidden className="absolute inset-x-[12%] top-[18%] aspect-square max-h-[46vh] rounded-full border border-papel/25" />
          <div className="relative mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-6xl flex-col px-4 pt-10 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <p data-hero className="text-sm font-extrabold tracking-wide text-crema uppercase">
                Pádel y fútbol con tus amigos
              </p>
              <h1 data-hero className="font-display text-hero mt-3 font-semibold tracking-tight">
                La cancha se aparta cuando el equipo paga.
              </h1>
              <p data-hero className="mx-auto mt-4 max-w-[46ch] text-lg text-crema/85">
                Cada cobro CoDi mueve la reserva: el apartado aparta la hora, los pagos de tus amigos marcan quién ya pagó y el último genera
                el cierre del capitán.
              </p>
              <div data-hero className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <a href="#partir" className="btn btn-sol btn-on-pitch btn-lg">
                  Ver cómo se parte
                </a>
                <Link href="/entrar?alta=1" className="btn btn-lg border border-papel/30 text-crema">
                  Crear cuenta
                </Link>
              </div>
            </div>
            <div className="mt-auto flex items-end justify-center gap-1 pt-6 sm:gap-4">
              <CastLoop
                webp="/landing/futbol.webp"
                png="/landing/futbol.png"
                width={320}
                height={540}
                alt="Teo patea el balón."
                className="w-[30%] max-w-44 sm:max-w-52"
              />
              <CastLoop
                webp="/landing/capitan.webp"
                png="/landing/capitan.png"
                width={320}
                height={540}
                alt=""
                priority
                className="w-[38%] max-w-56 sm:max-w-64"
              />
              <CastLoop
                webp="/landing/padel.webp"
                png="/landing/padel.png"
                width={320}
                height={540}
                alt="Renata juega pádel."
                className="hidden w-[30%] max-w-52 sm:block"
              />
            </div>
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-14 sm:gap-16 sm:px-6 md:gap-24 md:py-20">
          <HackathonNoticeBanner />
          <SplitDemo />

          <section data-reveal className="border-y border-line py-8">
            <h2 className="font-display text-3xl font-semibold text-cancha-deep sm:text-4xl">Qué es</h2>
            <p className="mt-3 max-w-[58ch] text-lg text-tinta">
              Una app para organizar una reta de pádel o fútbol con tus amigos y partir el pago de la cancha.
            </p>
            <h2 className="mt-8 font-display text-3xl font-semibold text-cancha-deep sm:text-4xl">El problema</h2>
            <p className="mt-3 max-w-[58ch] text-lg text-tinta">
              Quien reserva termina pagando todo. Luego persigue a cada amigo: transferencias, recordatorios y confusión de quién ya pagó.
            </p>
          </section>

          <section data-reveal aria-labelledby="como">
            <h2 id="como" className="font-display text-section font-semibold text-cancha-deep">
              Cómo funciona
            </h2>
            <ol className="mt-6 divide-y divide-line border-y border-line">
              {(
                [
                  ["memo", "Crea tu cuenta con tu correo."],
                  ["stadium", "Elige cancha y horario. El precio ya viene en la cancha."],
                  ["people", "Anota a tus amigos."],
                  ["coin", "Pagas el apartado con CoDi. En cuanto se paga, la hora queda apartada en automático."],
                  ["phone", "A cada amigo le llega su cobro CoDi al celular, directo a la cancha. Cuando paga, la app lo marca sola."],
                  ["bank", "Cuando cae el último pago, la app genera el cobro CoDi de cierre y el capitán le paga a la cancha lo que le falta de su parte."],
                ] as const
              ).map(([icon, text], index) => (
                <li key={text} className="grid grid-cols-[auto_1fr] items-center gap-3 py-4">
                  <span className="flex size-12 items-center justify-center">
                    <Emoji name={icon} alt="" size={40} />
                  </span>
                  <p className="text-lg leading-snug">
                    <span className="font-display text-cancha">{index + 1}. </span>
                    {text}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-4 max-w-[58ch] text-tinta">
              Quien crea la reta y paga el apartado es el capitán solo de esa reta. La siguiente la puede armar otra persona.
            </p>
          </section>

          <section data-reveal aria-labelledby="resuelve">
            <h2 id="resuelve" className="font-display text-section font-semibold text-cancha-deep">
              Qué resuelve
            </h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["check", "Nadie persigue los pagos."],
                  ["people", "Todos ven quién ya pagó."],
                  ["coin", "El apartado con CoDi aparta la hora en automático."],
                  ["handshake", "Cada quien paga su parte a la cancha."],
                ] as const
              ).map(([icon, text]) => (
                <li key={text} className="flex items-center gap-3 rounded-3xl border border-line px-4 py-3">
                  <Emoji name={icon} alt="" size={40} />
                  <p className="text-lg font-semibold text-tinta">{text}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-tinta-suave">
              En esta demostración las canchas ya vienen cargadas y los cobros CoDi usan montos de prueba; lee el aviso
              de arriba antes de pagar.
            </p>
          </section>

          <section aria-label="En la cancha" className="flex gap-4 overflow-x-auto pb-2">
            <figure data-reveal className="w-[78%] shrink-0 sm:w-[46%]">
              <CastLoop
                webp="/landing/futbol.webp"
                png="/landing/futbol.png"
                width={320}
                height={540}
                alt=""
                className="mx-auto w-48"
              />
              <figcaption className="mt-2 text-center">
                <span className="font-display text-2xl font-semibold">Fútbol</span>
                <span className="mt-1 block text-sm text-tinta-suave">La hora se sostiene con el equipo, no con un «va».</span>
              </figcaption>
            </figure>
            <figure data-reveal className="w-[78%] shrink-0 sm:w-[46%]">
              <CastLoop
                webp="/landing/padel.webp"
                png="/landing/padel.png"
                width={320}
                height={540}
                alt=""
                className="mx-auto w-48"
              />
              <figcaption className="mt-2 text-center">
                <span className="font-display text-2xl font-semibold">Pádel</span>
                <span className="mt-1 block text-sm text-tinta-suave">Igual en tenis y básquet: apartado, partes y la hora firme.</span>
              </figcaption>
            </figure>
          </section>

          <section className="flex flex-col items-start gap-4 pb-8">
            <h2 className="font-display text-section font-semibold text-cancha-deep">¿Juegan hoy?</h2>
            <Link href="/entrar?alta=1" className="btn btn-primary btn-lg">
              Armar una reta
            </Link>
          </section>
        </div>
      </LandingMotion>
    </main>
  );
}
