# Reta Completa

La cancha se aparta cuando el equipo paga.

Reta Completa es para rentar una hora de **fútbol, pádel, tenis o básquet**. El capitán deja un apartado, cada jugador paga su parte desde la app de su banco y, si el equipo se junta dentro de una hora, la reserva se confirma. Si no, la hora se libera, el apartado se queda como pena y las partes ya pagadas quedan para reembolso manual.

Hecho para el Hackatón México 2026. La fecha límite es el 15 de diciembre a las 23:59, hora de la Ciudad de México.

El cobro usa la API de pey (`https://api.pey.mx`) con el mismo cliente que Pa' llevar y Cáele: una API key, `bankAccountId` por cobro, expiración mínima de 360 segundos, timeout de 15 segundos y webhooks Standard Webhooks. La documentación copiada está en `docs/pey-api.md`.

## Cómo levantarlo

```bash
cp .env.example .env.local
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Sin variables, corre en mock: no llama a pey ni a Supabase. Los datos viven en `.data/reta.json`.

Cuentas de prueba:

| Quién | Correo | Contraseña | Rol |
| --- | --- | --- | --- |
| Beto Ríos | `beto@reta.completa` | `reta-demo` | Capitán |
| Lupe Canales | `lupe@reta.completa` | `reta-demo` | Dueña de cancha |

Lupe ya tiene cuatro canchas. Beto puede armar una reta enseguida.

```bash
npm test
npm run lint
npm run build
```

## El flujo del capitán

Es el modo por defecto (`PAYMENT_MODE=captain`).

1. El capitán elige la cancha y escribe el costo, el apartado, la hora y el **nombre y celular** de cada jugador.
2. El apartado se cobra a la cuenta del **dueño**.
3. Cuando llega el webhook del apartado, la cancha queda **reclamada** una hora, con cuenta regresiva.
4. A cada jugador le sale un cobro push (`POST /codi/pn`) con concepto tipo `Reta jueves 9 pm - Halcones` y un `numRef` propio. Hay QR de respaldo (`POST /codi/qr`) en `/pagar/<id>`. Quien juega no necesita cuenta.
5. Cada `codi.pn.payment_received` o `codi.qr.payment_received` marca a esa persona. El tablero muestra N/M.
6. Al caer la última parte, la reserva pasa a **confirmada**. El capitán debe transferirle al dueño el resto (`total − apartado`) con el **nombre del equipo** como referencia. Eso queda como pago al dueño, pendiente.
7. Si la hora se acaba incompleta, la reserva **falla**, la hora se libera, el apartado queda como **pena** y las partes ya pagadas quedan `refund_due`. La CLABE de quien pagó se guarda solo para ese reembolso. pey no tiene API de reembolso.

Si el celular del capitán está en la lista, en modo capitán esa parte no se le cobra a sí mismo: cuenta como cubierta y él la aporta dentro del pago al dueño.

### Modo directo

`PAYMENT_MODE=direct`, o el interruptor al armar la reta. El apartado y cada parte entran a la cuenta del dueño. No queda un pago pendiente del capitán.

pey sí permite destino por cobro (`bankAccountId` en `/codi/pn` y `/codi/qr`). Por eso el modo directo es posible y la plataforma no retiene el dinero en ninguno de los dos modos. El modo capitán es el default porque así lo pidió el producto: el capitán junta las partes y hace un solo pago al dueño. En ese modo el capitán concentra el dinero de sus compañeros antes de transferirlo; Reta Completa no lo custodia.

## Cuentas y roles

La cuenta es una sola: nombre, correo y contraseña. No hay rol de capitán ni de dueño. Quien arma una reta y paga el apartado es el capitán de esa reta. Quien fue anotado con su correo o su celular la ve en «Retas donde juego».

- El celular se pide la primera vez que apartas o pagas.
- Las canchas vienen cargadas. Registrar una cancha propia es un contacto, no una cuenta distinta.

Con `DATA_MODE=supabase` la sesión es Supabase Auth. Las políticas RLS están en `supabase/migrations/0001_init.sql`: cada rol lee lo suyo, el navegador no puede marcar un pago, y los webhooks escriben con la service role. Aplica `0001_init.sql` hasta `0005_session_flow.sql` en el SQL editor. `0002` quita el `EXECUTE` que Supabase deja por defecto en las funciones `SECURITY DEFINER` de pagos para que el navegador no pueda llamarlas por `/rest/v1/rpc`. El alta no usa la service role: `signup_account` (anon) confirma el correo y luego el formulario entra con la contraseña. No hace falta desactivar la confirmación de correo ni un proveedor de SMS. El callback es `{APP_URL}/auth/callback`.

## Variables

Están en `.env.example`, sin secretos.

| Variable | Para qué |
| --- | --- |
| `DATA_MODE` | `mock` (JSON local) o `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente y Realtime. Es pública |
| `SUPABASE_SERVICE_ROLE_KEY` | Escrituras del servidor. Nunca al navegador |
| `PEY_MODE` | `mock` no llama a api.pey.mx. `live` cobra de verdad |
| `PEY_API_KEY` | `Authorization: Bearer` contra pey. Solo hace falta en `live` |
| `PEY_WEBHOOK_SECRET` | Firma Standard Webhooks (`whsec_…`). También firma la simulación |
| `PAYMENT_MODE` | `captain` (default) o `direct` |
| `TEST_MODE` | `on` fuerza cada cargo a **$0.01**. No hay cinta en la interfaz |
| `DEMO_CHARGE_CENTS` | Si `TEST_MODE` está apagado, centavos que viajan al banco. Vacío = el monto real |
| `APP_URL` | Origen público, sin diagonal final |
| `CLAIM_WINDOW_SECONDS` | Ventana para juntar al equipo. Default 3600 |
| `DEFAULT_DEPOSIT_CENTS` | Apartado sugerido. Default 20000 ($200) |
| `CRON_SECRET` | Bearer de `GET /api/cron/reservations` |
| `SESSION_SECRET` | Solo firma la cookie cuando `DATA_MODE=mock` |

`TEST_MODE=on` cobra un centavo. `PEY_MODE=mock` no llama a pey. Ninguno de los dos muestra una cinta.

## Webhook de pey

En el portal de la API key, el webhook apunta a:

```text
{APP_URL}/api/pey
```

En local, con mock, no hace falta. El botón **Simular pago** firma un webhook y entra por el mismo handler. También existe `POST /api/dev/pey/confirm` con `{ "paymentId": "…" }`, solo si `PEY_MODE=mock`.

El handler:

- verifica la firma Standard Webhooks;
- deduplica por la cabecera `webhook-id` y por `transactionId`;
- actualiza el pago solo si seguía pendiente, enviado o vencido, para que dos avisos no cuenten dos veces;
- no ordena ni identifica pagos por `datePaid`, que solo tiene precisión de segundos.

En Postgres eso vive en `apply_codi_event` (un solo statement, con `for update`). En mock, las mutaciones van en serie dentro del proceso.

El vencimiento corre en `GET /api/cron/reservations` (cada minuto en `vercel.json`) y también al abrir la reta. Si el push ya cumplió 360 segundos y la reta sigue abierta, se reenvía, hasta 8 veces, después de confirmar en vivo que el cargo anterior sigue `PENDING`.

## Guion de $1 con 3 jugadores

Cobro real, de un peso por aviso, no el costo de la cancha:

```bash
PEY_MODE=live
TEST_MODE=off
DEMO_CHARGE_CENTS=100
DATA_MODE=supabase
```

1. Aplica `0001_init.sql` y luego `0002_lock_down_definer_functions.sql`. Crea al dueño y al capitán. Cada quien registra su CLABE y espera a que pey la marque `ACTIVE` (puede tardar días hábiles; la CLABE de prueba que publica pey se activa el mismo día y **no se devuelve**: úsala solo para este peso).
2. El dueño da de alta la cancha con esa cuenta.
3. El capitán arma una reta de 3 jugadores, con nombres y celulares que sí reciben notificación del banco.
4. Paga el apartado. En el banco se ve **$1.00**. En la app se ve el apartado real.
5. A los tres jugadores les llega su parte. Cada aviso también es de $1.00.
6. Al tercero, la reta queda confirmada y el capitán ve el monto real que le debe al dueño, con el nombre del equipo.

## Modo prueba de $0.01

```bash
TEST_MODE=on
```

Cada transferencia, simulada o real, sale por un centavo. No hay un aviso fijo en la página. Con `PEY_MODE=mock` no sale dinero: el botón **Simular pago** recorre el mismo webhook.

## Qué falta para producción

1. Proyecto de Vercel ligado a este repo y variables de arriba en el entorno.
2. Proyecto de Supabase con `0001` a `0005` aplicadas. Sin service role, el capitán y el dueño guardan con su sesión (`0005_session_flow.sql`). La service role sigue sirviendo para el webhook en vivo.
3. API key de pey con cobro habilitado, `PEY_MODE=live`, `PEY_WEBHOOK_SECRET` y la URL `{APP_URL}/api/pey` registrada.
4. CLABE del dueño (y del capitán, si se usa el modo capitán) registradas y en `ACTIVE`.
5. Quitar `TEST_MODE` y `DEMO_CHARGE_CENTS` cuando ya no sea demostración.
6. El reembolso sigue siendo manual. El aviso de WhatsApp está en stub: se guarda el texto, no se manda.
7. El cron de Vercel necesita `CRON_SECRET`.
