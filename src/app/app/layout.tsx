import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { signOut } from "@/app/entrar/actions";
import { expireAndResend } from "@/lib/service/flow";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await expireAndResend();
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b border-papel/10 bg-cancha-deep text-crema">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link href="/app" className="font-display text-2xl font-semibold">
            Reta Completa
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm font-bold">
            {user.role === "captain" ? (
              <>
                <Link className="btn btn-on-dark" href="/app/retas">
                  Retas
                </Link>
                <Link className="btn btn-on-dark" href="/app/equipos">
                  Equipos
                </Link>
                <Link className="btn btn-sol" href="/app/retas/nueva">
                  Nueva reta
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
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 py-6">
        <p className="mb-6 text-sm text-tinta-suave">
          {user.role === "captain" ? "Capitán" : "Dueño de cancha"} · {user.name}
        </p>
        {children}
      </div>
    </div>
  );
}
