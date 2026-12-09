import Link from "next/link";
import { LandingMotion } from "./_landing/animations";
import { MOTION_BOOT } from "./_landing/boot";
import { CastLoop } from "./_landing/cast";
import { SplitDemo } from "./_landing/demo";

export const metadata = {
  title: "Reta Completa — la cancha se aparta cuando el equipo paga",
  description: "El capi parte la hora. Cada quien paga su parte desde el banco y la cancha se confirma sola.",
};

export default function Landing() {
  return (
    <main className="flex flex-1 flex-col">
      <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      <LandingMotion>
        <header className="sticky top-0 z-40 border-b border-papel/10 bg-cancha-deep text-crema">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="min-w-0">
              <p className="font-display text-xl leading-none font-semibold tracking-tight sm:text-2xl">Reta Completa</p>
              <p className="mt-1 text-[0.7rem] font-bold tracking-wider text-papel uppercase">Jue · 21:00</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Link href="/entrar" className="btn btn-on-dark px-3">
                Entrar
              </Link>
              <Link href="/entrar?alta=1" className="btn btn-sol px-4">
                Armar
              </Link>
            </div>
          </div>
        </header>

        <section className="relative overflow-hidden bg-pitch text-crema">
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
                Fútbol, pádel, tenis, básquet
              </p>
              <h1 data-hero className="font-display text-hero mt-3 font-semibold tracking-tight">
                La cancha se aparta cuando el equipo paga.
              </h1>
              <p data-hero className="mx-auto mt-4 max-w-[42ch] text-lg text-crema/85">
                Beto, el capi, deja el apartado. Cada jugador pone su parte desde el banco. Si se junta el equipo, la hora
                queda. Si no, se libera.
              </p>
              <div data-hero className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <a href="#partir" className="btn btn-sol btn-on-pitch btn-lg">
                  Ver cómo se parte
                </a>
                <Link href="/entrar?alta=1&rol=owner" className="btn btn-lg border border-papel/30 text-crema">
                  Soy dueño de cancha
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

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-14 sm:px-6 md:gap-24 md:py-20">
          <SplitDemo />

          <section data-reveal className="border-y border-line py-8">
            <p className="font-display text-3xl leading-tight font-semibold text-cancha-deep sm:text-4xl">
              Hoy la reta vive en el chat y se cae a las ocho. Aquí la hora no existe hasta que el dinero está.
            </p>
            <p className="mt-3 max-w-[58ch] text-tinta-suave">
              El capi apunta el costo, el apartado, la hora y el nombre y celular de cada quien. Quien juega no crea
              cuenta: le llega el cobro y, si no aparece, paga con un código.
            </p>
          </section>

          <section data-reveal aria-labelledby="dinero">
            <h2 id="dinero" className="font-display text-section font-semibold text-cancha-deep">
              El dinero no se queda aquí
            </h2>
            <ol className="mt-6 divide-y divide-line border-y border-line">
              {[
                ["1", "El apartado entra a la cuenta del dueño. Con eso la cancha queda tomada una hora."],
                ["2", "Las partes le llegan al capi. Al cerrar, él hace un solo pago con el nombre del equipo."],
                ["3", "Si el dueño prefiere, cada parte también le entra directo. Si la hora se vence, el apartado se queda como pena y lo ya pagado queda para reembolso."],
              ].map(([n, text]) => (
                <li key={n} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-3 py-4">
                  <span className="font-display text-2xl text-cancha">{n}</span>
                  <p className="text-lg leading-snug">{text}</p>
                </li>
              ))}
            </ol>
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
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/entrar?alta=1&rol=captain" className="btn btn-primary btn-lg">
                Armar una reta
              </Link>
              <Link href="/entrar?alta=1&rol=owner" className="btn btn-sol btn-lg">
                Registrar mi cancha
              </Link>
            </div>
          </section>
        </div>
      </LandingMotion>
    </main>
  );
}
