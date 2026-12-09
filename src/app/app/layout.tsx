import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { signOut } from "@/app/entrar/actions";
import { expireAndResend } from "@/lib/service/flow";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await expireAndResend();
  const captain = user.role === "captain";
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b border-papel/10 bg-cancha text-papel">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/app" className="font-display text-2xl font-semibold">
            Reta Completa
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-bold md:flex">
            {captain ? (
              <>
                <Link className="btn btn-on-dark" href="/app/retas">
                  Retas
                </Link>
                <Link className="btn btn-on-dark" href="/app/equipos">
                  La banda
                </Link>
                <Link className="btn btn-sol" href="/app/retas/nueva">
                  Armar reta
                </Link>
              </>
            ) : (
              <>
                <Link className="btn btn-on-dark" href="/app/canchas">
                  Canchas
                </Link>
                <Link className="btn btn-sol" href="/app/canchas/nueva">
                  Nueva cancha
                </Link>
              </>
            )}
            <form action={signOut}>
              <button className="btn btn-on-dark">Salir</button>
            </form>
          </nav>
          <form action={signOut} className="md:hidden">
            <button className="btn btn-on-dark min-h-11 px-3">Salir</button>
          </form>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-5 pb-28 md:px-5 md:py-8">
        <p className="mb-4 text-sm font-bold text-tinta-suave">
          {captain ? "Capi" : "Dueño"} · {user.name}
        </p>
        {children}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-papel px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:hidden">
        <div className="mx-auto flex max-w-lg items-stretch gap-2">
          {captain ? (
            <>
              <Link className="btn btn-ghost min-h-14 flex-1" href="/app/retas">
                Retas
              </Link>
              <Link className="btn btn-primary min-h-14 flex-[1.4]" href="/app/retas/nueva">
                Armar reta
              </Link>
              <Link className="btn btn-ghost min-h-14 flex-1" href="/app/equipos">
                Banda
              </Link>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost min-h-14 flex-1" href="/app/canchas">
                Canchas
              </Link>
              <Link className="btn btn-primary min-h-14 flex-[1.4]" href="/app/canchas/nueva">
                Nueva cancha
              </Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
