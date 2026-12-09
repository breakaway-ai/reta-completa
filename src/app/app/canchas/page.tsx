import Link from "next/link";
import { requireUser } from "@/lib/auth/current";

export default async function CanchasPage() {
  await requireUser();
  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-display text-4xl font-semibold text-tinta">¿Quieres registrar tu cancha?</h1>
      <p className="text-tinta">
        Esto es un demo. Las canchas ya vienen cargadas, con nombre, precio, apartado y horarios. Más adelante el dueño podrá subir la suya.
      </p>
      <Link className="btn btn-primary w-full" href="/contacto">Contáctanos</Link>
      <Link className="btn btn-ghost w-fit" href="/app">Volver</Link>
    </main>
  );
}
