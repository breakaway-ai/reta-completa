import Link from "next/link";
import { dataMode } from "@/lib/env";
import { AuthForm } from "./form";

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ alta?: string }> }) {
  const params = await searchParams;
  const alta = params.alta === "1";
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line bg-cancha text-papel">
        <div className="mx-auto flex max-w-lg px-4 py-3">
          <Link href="/" className="font-display text-2xl font-semibold">
            Reta Completa
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center gap-6 px-4 py-8 text-center">
        <div>
          <p className="text-3xl" aria-hidden>
            {alta ? "👋" : "🔑"}
          </p>
          <h1 className="font-display text-4xl font-semibold text-tinta">{alta ? "Crea tu cuenta" : "Entra"}</h1>
          <p className="mt-2 text-tinta">
            {alta ? "Nombre, correo y contraseña. El celular lo pedimos cuando apartas." : "La misma cuenta sirve para armar retas y para jugar."}
          </p>
        </div>
        <div className="w-full text-left">
          <AuthForm alta={alta} mock={dataMode() === "mock"} />
        </div>
        <p className="text-sm text-tinta">
          {alta ? (
            <Link href="/entrar" className="btn btn-ghost min-h-12">
              Ya tengo cuenta
            </Link>
          ) : (
            <Link href="/entrar?alta=1" className="btn btn-ghost min-h-12">
              Crear cuenta
            </Link>
          )}
        </p>
      </main>
    </div>
  );
}
