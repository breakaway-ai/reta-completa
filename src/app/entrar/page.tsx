import Link from "next/link";
import { dataMode } from "@/lib/env";
import { AuthForm } from "./form";

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ alta?: string; rol?: string }> }) {
  const params = await searchParams;
  const alta = params.alta === "1";
  const role = params.rol === "owner" ? "owner" : "captain";
  return (
    <div className="flex flex-1 flex-col">
    <header className="border-b border-papel/10 bg-cancha-deep text-crema">
      <div className="mx-auto flex max-w-lg px-5 py-3">
        <Link href="/" className="font-display text-2xl font-semibold">
          Reta Completa
        </Link>
      </div>
    </header>
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center gap-6 px-5 py-10 text-center">
      <div>
        <h1 className="font-display text-4xl font-semibold text-cancha-deep">{alta ? "Crea tu cuenta" : "Entra"}</h1>
        <p className="mt-2 text-tinta-suave">
          {alta
            ? role === "owner"
              ? "Vas a registrar canchas y ver apartados, partes y penas."
              : "Vas a armar equipos y retas."
            : "Capitanes y dueños usan la misma puerta."}
        </p>
      </div>
      {alta ? (
        <div className="flex justify-center gap-2">
          <Link href="/entrar?alta=1&rol=captain" className={`btn ${role === "captain" ? "btn-primary" : "btn-ghost"}`}>
            Capitán
          </Link>
          <Link href="/entrar?alta=1&rol=owner" className={`btn ${role === "owner" ? "btn-primary" : "btn-ghost"}`}>
            Dueño de cancha
          </Link>
        </div>
      ) : null}
      <div className="w-full text-left">
        <AuthForm alta={alta} role={role} mock={dataMode() === "mock"} />
      </div>
      <p className="text-sm text-tinta-suave">
        {alta ? (
          <Link href="/entrar" className="font-bold text-cancha">
            Ya tengo cuenta
          </Link>
        ) : (
          <Link href="/entrar?alta=1" className="font-bold text-cancha">
            Crear cuenta
          </Link>
        )}
      </p>
    </main>
    </div>
  );
}
