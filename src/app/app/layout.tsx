import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { expireAndResend } from "@/lib/service/flow";
import { Emoji } from "@/components/emoji";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  await expireAndResend();
  return (
    <div className="flex min-h-full flex-1 bg-papel">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col gap-3 border-r border-line bg-papel p-5 min-[900px]:flex">
        <Link href="/app" className="font-display text-2xl font-semibold text-cancha">
          Reta Completa
        </Link>
        <Link href="/app/retas/nueva" className="btn btn-primary btn-pop btn-lg mt-2 w-full text-lg">
          <Emoji name="plus" alt="" size={28} />
          Armar
        </Link>
        <nav className="mt-4 flex flex-col gap-1 text-base font-bold text-tinta">
          <Link href="/app" className="flex min-h-12 items-center gap-3 rounded-2xl px-3 hover:bg-arcilla-soft">
            <Emoji name="trophy" alt="" size={32} /> Mis retas
          </Link>
          <Link href="/app/ajustes" className="flex min-h-12 items-center gap-3 rounded-2xl px-3 hover:bg-arcilla-soft">
            <Emoji name="gear" alt="" size={32} /> Ajustes
          </Link>
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col min-[900px]:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-cancha px-4 py-3 text-papel min-[900px]:hidden">
          <Link href="/app" className="font-display text-2xl font-semibold">
            Reta Completa
          </Link>
        </header>
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-4 pb-32 min-[900px]:px-8 min-[900px]:pt-8 min-[900px]:pb-10">
          {children}
        </div>
      </div>
      <Link
        href="/app/retas/nueva"
        aria-label="Armar reta"
        className="btn btn-primary btn-pop fixed right-4 bottom-24 z-50 size-16 rounded-full p-0 shadow-none min-[900px]:hidden"
      >
        <Emoji name="plus" alt="" size={36} />
      </Link>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-papel px-6 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] min-[900px]:hidden">
        <div className="mx-auto flex max-w-sm items-end justify-around">
          <Link href="/app" className="flex min-h-14 min-w-16 flex-col items-center gap-0.5 text-xs font-extrabold text-tinta">
            <Emoji name="trophy" alt="" size={32} />
            Retas
          </Link>
          <Link href="/app/ajustes" className="flex min-h-14 min-w-16 flex-col items-center gap-0.5 text-xs font-extrabold text-tinta">
            <Emoji name="gear" alt="" size={32} />
            Ajustes
          </Link>
        </div>
      </nav>
    </div>
  );
}
