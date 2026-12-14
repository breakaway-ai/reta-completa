import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Términos · Reta Completa" };

export default function TerminosPage() {
  return (
    <LegalPage title="Términos">
      <p>
        Reta Completa es una demostración del Hackatón México 2026. Al usarla aceptas que el servicio puede cambiar o
        apagarse al terminar el evento.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Demostración, no servicio real</h2>
      <p>
        Las canchas, horarios y reservas que ves en la app son ficticios: sirven para mostrar el flujo del producto, no
        para apartar una cancha de verdad ni para contratar con los nombres que aparecen en pantalla.
      </p>
      <p>
        Si pagas con CoDi en la demostración, el cargo que sale a tu banco es de $0.01 por movimiento (aunque la
        pantalla muestre otra cantidad). Ese dinero va a una cuenta de prueba del equipo desarrollador, no al dueño o
        capitán que ves en la interfaz. No hay devoluciones automáticas: trata cualquier pago como donación al demo; si
        pagaste por error, escríbenos por la página de contacto y lo vemos a mano, sin garantía.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">La hora y el dinero</h2>
      <p>
        La renta es entre el equipo y el dueño de la cancha. El apartado entra a la cuenta del dueño. En el modo del
        capitán, las partes le llegan a él y después él le paga al dueño el resto, con el nombre del equipo. En el modo
        directo, cada parte también entra al dueño. Reta Completa no custodia el dinero.
      </p>
      <p>
        El cobro se autoriza en la app del banco, por CoDi. Si la hora no se junta, el apartado se queda como pena de la
        cancha y las partes ya pagadas quedan anotadas para un reembolso manual. pey no ofrece una devolución automática
        y nosotros tampoco la hacemos solos.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Modo prueba</h2>
      <p>
        Cuando el modo prueba está activo, el monto que viaja al banco es de $0.01 aunque la pantalla muestre el costo
        real de la cancha. En modo simulado no sale ningún cargo. Esos modos son para demostrar el flujo, no para cobrar
        una renta de verdad.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Cuentas</h2>
      <p>
        La cuenta se crea con nombre, correo y contraseña. El celular se pide al apartar o al pagar, para el cobro. Eres responsable
        de los nombres y celulares que anotas en tu equipo.
      </p>
      <p className="text-sm text-tinta-suave">Última actualización: 9 de diciembre de 2026.</p>
    </LegalPage>
  );
}
