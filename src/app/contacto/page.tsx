import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Contacto · Reta Completa" };

export default function ContactoPage() {
  return (
    <LegalPage title="Contacto">
      <p>Reta Completa es de Breakaway AI, hecha para el Hackatón México 2026.</p>
      <p>
        Para pedir el borrado de una cuenta, de un nombre o de un celular, o para cualquier duda del demo, escribe al
        equipo en{" "}
        <a className="font-bold text-cancha" href="https://github.com/breakaway-ai/reta-completa">
          github.com/breakaway-ai/reta-completa
        </a>
        . Mientras dure la demostración, esas solicitudes se atienden a mano.
      </p>
    </LegalPage>
  );
}
