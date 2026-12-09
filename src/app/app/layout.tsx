import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { signOut } from "@/app/entrar/actions";
import { expireAndResend } from "@/lib/service/flow";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await expireAndResend();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 py-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link href="/app" className="font-display text-2xl font-semibold text-cancha-deep">
          Reta Completa
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm font-bold">
          {user.role === "captain" ? (
            <>
              <Link className="btn btn-ghost" href="/app/retas">
                Retas
              </Link>
              <Link className="btn btn-ghost" href="/app/equipos">
                Equipos
              </Link>
              <Link className="btn btn-primary" href="/app/retas/nueva">
                Nueva reta
              </Link>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost" href="/app/canchas">
                Canchas
              </Link>
              <Link className="btn btn-primary" href="/app/canchas/nueva">
                Nueva cancha
              </Link>
            </>
          )}
          <form action={signOut}>
            <button className="btn btn-ghost">Salir</button>
          </form>
        </nav>
      </header>
      <p className="mb-6 text-sm text-tinta-suave">
        {user.role === "captain" ? "Capitán" : "Dueño de cancha"} · {user.name}
      </p>
      {children}
    </div>
  );
}
