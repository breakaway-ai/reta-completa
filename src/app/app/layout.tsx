import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { signOut } from "@/app/entrar/actions";
import { expireAndResend } from "@/lib/service/flow";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  await expireAndResend();
  return (
    <div className="flex flex-1 flex-col bg-papel">
      <header className="sticky top-0 z-40 border-b border-line bg-cancha text-papel">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/app" className="font-display text-2xl font-semibold">
            Reta Completa
          </Link>
          <form action={signOut}>
            <button className="btn btn-on-dark min-h-11">Salir</button>
          </form>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-5 pb-28">
        {children}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-papel px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg gap-2">
          <Link className="btn btn-ghost min-h-14 flex-1" href="/app">
            Mis retas
          </Link>
          <Link className="btn btn-primary min-h-14 flex-[1.3]" href="/app/retas/nueva">
            Armar reta
          </Link>
        </div>
      </nav>
    </div>
  );
}
