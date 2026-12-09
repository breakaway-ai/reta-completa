import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Aviso de privacidad · Reta Completa" };

export default function PrivacidadPage() {
  return (
    <LegalPage title="Aviso de privacidad">
      <p>
        Reta Completa es un proyecto de demostración de Breakaway AI para el Hackatón México 2026. Sirve para apartar
        una hora de cancha cuando el equipo paga su parte.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Qué datos guardamos</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>De quien crea cuenta: nombre, correo y, cuando aparta o paga, su celular de 10 dígitos y, si la da, su CLABE.</li>
        <li>De quien juega y no crea cuenta: nombre y celular de 10 dígitos, para enviarle el cobro.</li>
        <li>La reta: cancha, horario, costo, apartado y el estado de cada parte.</li>
        <li>La CLABE de quien pagó, solo para armar un reembolso manual si la hora no se junta. No hay forma automática de devolver.</li>
      </ul>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Pagos</h2>
      <p>
        El cobro sale por CoDi, a través de pey, hacia la cuenta del dueño o del capitán. Reta Completa no retiene el
        dinero ni guarda la cuenta bancaria completa más allá de esa CLABE de reembolso y la CLABE de destino que el
        dueño o el capitán registran. En modo prueba cada aviso es de $0.01, o se simula sin salir a un banco.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Quién los ve</h2>
      <p>
        El capitán de esa reta y el dueño de esa cancha. Para operar usamos a Supabase (cuentas y base de datos), Vercel
        (el sitio) y pey (el cobro CoDi). No vendemos los datos ni los usamos para publicidad.
      </p>
      <h2 className="font-display text-2xl font-semibold text-cancha-deep">Tus derechos</h2>
      <p>
        Puedes pedir el acceso, la corrección o el borrado de tu cuenta, de tu nombre y de tu celular. Mientras esto sea
        una demostración, la solicitud se atiende a mano: escríbenos desde la página de contacto.
      </p>
      <p className="text-sm text-tinta-suave">Última actualización: 9 de diciembre de 2026.</p>
    </LegalPage>
  );
}
