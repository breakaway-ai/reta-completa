<div align="center">

# ⚽ Reta Completa

### La cancha se aparta cuando el equipo paga.

Organiza una reta de fútbol, pádel, tenis o básquet con tus amigos y parte el pago de la cancha con **CoDi**.<br>
Cada cobro mueve la reserva: el apartado aparta la hora, los pagos del equipo se marcan solos y el último genera el cierre del capitán.

**[🌐 Demo en vivo](https://reta-completa.vercel.app)** · **[📽️ Video](#-video-de-demostración)** · **[🧪 Cómo probarlo](#-instrucciones-para-probar)** · **[🔌 Uso del API de pey](#-cómo-usamos-codi-y-el-api-de-pey)**

<br>

<table>
  <tr>
    <td align="center"><img src="public/landing/futbol.png" width="150" alt="Teo, jugador de fútbol"></td>
    <td align="center"><img src="public/landing/capitan.png" width="170" alt="Beto, el capitán, con su celular"></td>
    <td align="center"><img src="public/landing/padel.png" width="150" alt="Renata, jugadora de pádel"></td>
  </tr>
</table>

Proyecto para el **Hackatón México 2026** · Next.js · Supabase · CoDi vía API de pey

> **Aviso para quien pruebe la demo:** canchas y reservas son **ficticias**. Los CoDi son reales pero en **modo prueba** ($0.01 al banco); el dinero va a una **cuenta de demostración**, no a los dueños de la app, y **no hay devoluciones automáticas**.

</div>

---

## 📋 Contenido

1. [El problema](#-el-problema)
2. [La solución](#-la-solución)
3. [Descripción para la entrega](#-descripción-para-la-entrega)
4. [Cómo funciona, paso a paso](#-cómo-funciona-paso-a-paso)
5. [Cómo usamos CoDi y el API de pey](#-cómo-usamos-codi-y-el-api-de-pey)
6. [Quién paga cuánto](#-quién-paga-cuánto)
7. [Estados de una reta](#-estados-de-una-reta)
8. [Arquitectura](#-arquitectura)
9. [Instrucciones para probar](#-instrucciones-para-probar)
10. [Correr en local](#-correr-en-local)
11. [Variables de entorno](#-variables-de-entorno)
12. [Seguridad y buenas prácticas](#-seguridad-y-buenas-prácticas)
13. [Componentes previos y de terceros](#-componentes-previos-y-de-terceros)
14. [Equipo](#-equipo)

---

## 😩 El problema

Quien reserva la cancha termina pagando todo. Luego persigue a cada amigo: transferencias sueltas, recordatorios en el chat y la eterna duda de quién ya pagó. Y del otro lado, la cancha aparta una hora con un «va» que muchas veces no llega.

## 💡 La solución

**Reta Completa** convierte el pago de la cancha en un flujo de cobros CoDi que se sostiene solo:

| | |
| --- | --- |
| 🪙 **El apartado aparta la hora** | El capitán paga un apartado por CoDi. Cuando pey avisa que cayó, la hora queda apartada en automático. |
| 📱 **Cada amigo recibe su cobro** | A cada jugador le llega un cobro CoDi al celular (push) o paga con un QR. No necesita cuenta. |
| ✅ **La app marca quién pagó** | Cada pago confirmado por webhook marca al jugador. Todos ven el `N/M ya pagaron`. |
| 🏦 **El último pago genera el cierre** | Al caer la última parte, la app le manda al capitán el cobro CoDi de lo que le falta para cerrar con la cancha. |
| ⏳ **Reloj de una hora** | Si el equipo no completa a tiempo, la hora se libera, el apartado se queda como pena para la cancha y las partes pagadas quedan marcadas para reembolso. |

Una sola cuenta para todos: **quien crea la reta y paga el apartado es el capitán solo de esa reta**. La siguiente la puede armar cualquiera.

---

## 📝 Descripción para la entrega

> Versión corta (menos de 500 palabras) para el campo «Descripción» del Portal.

**Reta Completa** es una app web para organizar una reta (fútbol, pádel, tenis o básquet) con amigos y partir el pago de la cancha sin que nadie persiga a nadie. Hoy quien reserva paga todo y luego cobra uno por uno; la cancha, por su lado, aparta horas que a veces nadie paga.

En Reta Completa cada cobro CoDi mueve el estado de la reserva:

1. El capitán elige cancha y horario, anota a sus amigos (nombre y celular) y paga un **apartado** por CoDi.
2. Cuando llega el webhook del pago, la hora queda **apartada** y arranca un reloj de una hora.
3. A cada amigo le llega su **cobro CoDi** al celular, por la parte igual que le toca (el capitán cuenta como jugador). Si la notificación no llega, puede pagar con un **QR CoDi**.
4. Cada pago confirmado marca al jugador en tiempo real.
5. Con el último pago la reserva se **confirma** y la app genera el **cobro CoDi de cierre** del capitán por lo que le falte de su parte.
6. Si el equipo no completa a tiempo, la reserva falla, la hora se libera y el apartado queda como pena para la cancha.

**Cómo usamos el API de pey.** Todo el dinero se mueve con el API de pey (`https://api.pey.mx`):

- `POST /codi/pn` envía los cobros push al celular del capitán (apartado y cierre) y de cada jugador (su parte). Cada cobro lleva un concepto legible («Reta jueves 9 pm - Halcones»), un `numRef` único, `metadata` con el id del pago y el `bankAccountId` de quien debe recibir el dinero.
- `POST /codi/qr` genera un QR CoDi de respaldo con la misma información.
- Los webhooks `codi.pn.payment_received` y `codi.qr.payment_received`, firmados con Standard Webhooks, son la fuente de verdad: al recibirlos la app marca el pago, aparta la hora, confirma la reta o registra el cierre. `bank.account.updated` activa la CLABE de un capitán.
- `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}` concilian pagos si un webhook se retrasa.
- `POST /bank-account` y `GET /bank-account/{id}` registran y consultan la CLABE del capitán.

Reta Completa **no concentra dinero**: cada cobro se dirige con `bankAccountId` directo a la cuenta que debe recibirlo (la cancha o, si su cuenta ya está verificada, el capitán). Las canchas de la demo son ficticias y, mientras no hay canchas reales afiliadas, sus cobros llegan a la cuenta de prueba que publica pey en su documentación.

---

## 🧭 Cómo funciona, paso a paso

```mermaid
flowchart LR
    A["📝 Crear cuenta<br/>nombre, correo y contraseña"] --> B["🏟️ Elegir cancha<br/>y horario"]
    B --> C["👥 Anotar a la banda<br/>nombre y celular"]
    C --> D["🧮 Ver el reparto<br/>partes iguales"]
    D --> E["🪙 Pagar el apartado<br/>CoDi"]
    E --> F["⏳ Hora apartada<br/>reloj de 60 min"]
    F --> G["📱 Cobro CoDi<br/>a cada amigo"]
    G --> H["✅ Reta confirmada"]
    H --> I["🏦 Cierre CoDi<br/>del capitán"]
    I --> J["🎉 ¡A jugar!"]
```

1. **Crear cuenta.** Solo nombre, correo y contraseña. No hay roles: cualquier persona puede armar una reta.
2. **Elegir cancha y horario.** Las canchas ya vienen cargadas con su precio por hora y su apartado. Son de ejemplo (nombres «Dummy» y «Dirección dummy, no real»).
3. **Anotar a la banda.** Nombre y celular de 10 dígitos de cada amigo; el correo es opcional y sirve para que la reta aparezca en su cuenta.
4. **Primera vez:** la app pide tu celular (ahí llega el cobro del apartado) y tu **CLABE**, que se registra en pey.
5. **Elegir a quién le pagan tus amigos** en la pantalla «Así se paga»:
   - **Que le paguen a la cancha** (disponible siempre): cada amigo paga directo a la cancha y tú solo cierras tu parte.
   - **Que me paguen a mí**: tus amigos te pagan a ti y al final tú le pagas a la cancha. Se desbloquea cuando Banxico verifica tu CLABE; mientras tanto aparece bloqueada con el aviso «Tu cuenta CoDi está en revisión».
6. **Pagar el apartado.** Te llega la notificación CoDi; si no, en «Ver el apartado» hay un QR.
7. **Enviar los cobros.** En el tablero de la reta tocas «Enviar cobro» en cada amigo. Cada uno también tiene su página `/pagar/<id>` con QR.
8. **Ver quién pagó.** El tablero se refresca solo y muestra el reloj y el `N/M ya pagaron`.
9. **Cerrar.** Al caer el último pago, te llega el cobro CoDi de cierre. En «Cómo quedó» ves el detalle y puedes pagarlo con QR.

---

## 🔌 Cómo usamos CoDi y el API de pey

El cliente está en [`src/lib/pey/client.ts`](src/lib/pey/client.ts). Usa `Authorization: Bearer <API key>`, un timeout de 15 segundos y la expiración mínima que acepta pey para cobros (360 segundos). Los montos viajan en pesos; internamente todo se guarda en centavos.

### Endpoints que llamamos

| Endpoint | Para qué lo usamos | Dónde |
| --- | --- | --- |
| `POST /codi/pn` | Cobro push al celular: apartado del capitán, parte de cada jugador y cierre del capitán. Lleva `amount`, `phoneNumber`, `concept`, `expiration: 360`, `numRef`, `metadata` y `bankAccountId`. | `createPush` |
| `POST /codi/qr` | QR CoDi de respaldo con `generateImage: true` cuando la notificación no llega o el jugador prefiere escanear. | `createQr` |
| `GET /transaction/{id}` | Conciliación: confirmar si un push ya se pagó aunque el webhook no haya llegado, y antes de reenviar uno vencido. | `getTransaction` |
| `GET /transaction/codi/qr/{id}` | Conciliación de los pagos hechos con QR. | `getQrTransactions` |
| `POST /bank-account` | Registrar la CLABE del capitán (`entity: PERSON`) para que Banxico la verifique. | `registerBankAccount` |
| `GET /bank-account/{id}` | Consultar si la CLABE ya está `ACTIVE`. | `getBankAccount` |

### Webhooks que recibimos

Todos llegan a **`POST /api/pey`** ([`src/app/api/pey/route.ts`](src/app/api/pey/route.ts)) y se verifican con la librería `standardwebhooks` ([`src/lib/pey/webhook.ts`](src/lib/pey/webhook.ts)).

| Evento | Qué hace la app |
| --- | --- |
| `codi.pn.payment_received` / `codi.qr.payment_received` | Marca el pago. Según su tipo: **apartado** → la reta pasa a `claimed` y arranca el reloj; **parte** → si ya pagaron todos, la reta pasa a `confirmed` y se genera el cierre; **cierre** → se registra el pago a la cancha. |
| `bank.account.updated` (`codiStatus: ACTIVE`) | Activa la CLABE del capitán o de la cancha; desde ahí se desbloquea «Que me paguen a mí». |

### Qué pasa cuando llega un pago

```mermaid
sequenceDiagram
    autonumber
    actor Cap as 🧢 Capitán
    participant App as Reta Completa
    participant Pey as API de pey
    participant Bank as App del banco (CoDi)
    actor Ami as 👥 Amigos

    Cap->>App: Crea la reta (cancha, hora, banda)
    App->>Pey: POST /codi/pn (apartado → cuenta de la cancha)
    Pey->>Bank: Notificación CoDi al capitán
    Bank-->>Pey: El capitán autoriza el pago
    Pey-->>App: webhook codi.pn.payment_received
    App->>App: Reta «apartada», reloj de 60 min
    Cap->>App: «Enviar cobro» a cada amigo
    App->>Pey: POST /codi/pn (parte de cada amigo)
    Pey->>Bank: Notificación CoDi a cada amigo
    Bank-->>Pey: Cada amigo paga su parte
    Pey-->>App: webhook por cada pago
    App->>App: Marca quién pagó (N/M)
    Note over App: Cae el último pago
    App->>App: Reta «confirmada»
    App->>Pey: POST /codi/pn (cierre del capitán → cancha)
    Pey->>Bank: Notificación CoDi al capitán
    Bank-->>Pey: El capitán paga el cierre
    Pey-->>App: webhook codi.pn.payment_received
    App->>App: Cierre pagado · ¡Lista para jugar!
```

### Robustez del flujo de pago

- **Firma obligatoria.** Un webhook sin firma válida responde `401` y no toca nada.
- **Idempotencia doble.** Se deduplica por la cabecera `webhook-id` y por `transactionId`. Dos avisos del mismo pago no cuentan dos veces.
- **Un solo statement en Postgres.** En Supabase la transición vive en la función `apply_codi_event` (con `for update`), así que dos pagos simultáneos no se pisan.
- **Monto verificado.** Si el monto recibido es menor al cobrado, se registra como `amount_mismatch` y no avanza la reta.
- **Identidad por transacción, no por fecha.** No se ordena ni identifica por `datePaid`, que solo tiene precisión de segundos.
- **Reenvío automático.** Un cron cada minuto (`/api/cron/reservations`, ver [`vercel.json`](vercel.json)) vence las retas fuera de tiempo y reenvía los cobros push que ya caducaron (hasta 8 intentos), pero antes consulta a pey que el anterior siga sin pagarse.
- **Conciliación.** Al abrir una reta se consultan en pey los cobros abiertos; si alguno ya se pagó, se aplica como si hubiera llegado el webhook.
- **Concepto legible.** Cada cobro dice qué es: `Reta jueves 9 pm - Halcones` (máximo 40 caracteres ASCII), con un `numRef` único.

### A dónde va el dinero

Reta Completa **nunca recibe ni custodia dinero**. Cada cobro lleva el `bankAccountId` de su destino:

| Cobro | Quién paga | A quién le llega |
| --- | --- | --- |
| Apartado | Capitán | Cancha |
| Parte de cada amigo, modo «a la cancha» | Amigo | Cancha |
| Parte de cada amigo, modo «a mí» (CLABE verificada) | Amigo | Capitán |
| Cierre | Capitán | Cancha |

> **Nota sobre la demo.** Las canchas son ficticias. Mientras no hay canchas reales afiliadas, la variable `PEY_DEMO_BANK_ACCOUNT_ID` hace que los cobros de la demo lleguen a la **cuenta de prueba que publica pey en su documentación** (a nombre de Ramón Orraca). pey indica que los pagos a esa cuenta **no se devuelven**, por eso la demo cobra montos mínimos.

---

## 🧮 Quién paga cuánto

Todos ponen lo mismo, **contando al capitán**. Si la división no es exacta, los centavos sobrantes se reparten entre los primeros jugadores para que todo sume el total ([`src/lib/domain/share.ts`](src/lib/domain/share.ts)).

```text
parte = total de la cancha ÷ (amigos + 1)
```

El cierre del capitán depende de a quién le pagaron los amigos:

| Modo | Cierre del capitán |
| --- | --- |
| Los amigos le pagan **a la cancha** (o la CLABE del capitán aún no está activa) | `máx(0, parte del capitán − apartado)` |
| Los amigos le pagan **al capitán** (CLABE activa) | `total − apartado` |

### Ejemplo de la portada: $1,200, 4 personas

```mermaid
flowchart TB
    T["🏟️ Cancha: $1,200 la hora<br/>4 personas → $300 cada quien"]
    T --> B["🧢 Beto, capitán<br/>apartado $200 + cierre $100"]
    T --> A["Ana · $300"]
    T --> L["Luis · $300"]
    T --> D["Diego · $300"]
    B --> C["🏦 Cancha recibe $1,200"]
    A --> C
    L --> C
    D --> C
```

| Concepto | Modo «a la cancha» | Modo «a mí» |
| --- | ---: | ---: |
| Apartado del capitán → cancha | $200 | $200 |
| Ana, Luis y Diego | $900 → cancha | $900 → capitán |
| Cierre del capitán → cancha | **$100** ($300 − $200) | **$1,000** ($1,200 − $200) |
| La cancha recibe | $1,200 | $1,200 |
| El capitán puso de su bolsa | $300 | $300 |

### Ejemplo con una cancha de la demo: Básquet Dummy 1

$900 la hora, apartado de $250, capitán + 1 amigo → $450 cada quien. En modo «a la cancha» el amigo paga $450 a la cancha y el capitán cierra con **$450 − $250 = $200**.

---

## 🚦 Estados de una reta

```mermaid
stateDiagram-v2
    [*] --> draft: El capitán arma la reta
    draft --> claimed: Webhook del apartado
    claimed --> confirmed: Pagaron todos antes del reloj
    claimed --> failed: Se acabó el reloj
    confirmed --> failed: Se acabó el reloj sin el cierre
    confirmed --> [*]: Cierre pagado (o no hace falta)
    failed --> [*]: Hora libre · apartado = pena · partes = reembolso
    draft --> cancelled: El capitán cancela
```

| Estado | Qué significa |
| --- | --- |
| `draft` | La reta existe y el cobro del apartado ya salió, pero aún no se paga. |
| `claimed` | El apartado cayó. La hora está apartada y corre el reloj (`CLAIM_WINDOW_SECONDS`, 3600 por defecto). |
| `confirmed` | Todas las partes llegaron antes del límite. Se crea el pago a la cancha y, si hace falta, el cobro CoDi de cierre. El mismo reloj sigue corriendo hasta que el capitán cierra. |
| `failed` | No se completó a tiempo. La hora se libera, el apartado se queda como pena de la cancha y las partes ya pagadas quedan como `refund_due` para reembolso manual (pey no tiene API de reembolsos). |

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
    subgraph Cliente["📱 Navegador"]
        UI["Next.js App Router<br/>React 19 · Tailwind 4"]
    end

    subgraph Vercel["▲ Vercel"]
        SA["Server Actions<br/>crear reta · enviar cobro · QR"]
        WH["POST /api/pey<br/>webhook firmado"]
        CR["GET /api/cron/reservations<br/>cada minuto"]
        SVC["lib/service/flow.ts<br/>lógica de cobros"]
        PEYC["lib/pey/client.ts"]
    end

    subgraph Supabase["🟩 Supabase"]
        AUTH["Auth<br/>correo y contraseña"]
        DB[("Postgres + RLS<br/>apply_codi_event")]
    end

    PEY["💳 API de pey<br/>api.pey.mx"]
    BANK["🏦 Bancos · CoDi / SPEI"]

    UI --> SA --> SVC
    SVC --> PEYC --> PEY
    PEY <--> BANK
    PEY -- webhooks --> WH --> SVC
    CR --> SVC
    SVC --> DB
    UI --> AUTH
```

| Capa | Tecnología |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, GSAP y Motion para la portada |
| Backend | Server Actions y Route Handlers de Next.js en Vercel (runtime Node.js) |
| Datos | Supabase Postgres con RLS y funciones `SECURITY DEFINER` para pagos; modo `mock` con JSON local para desarrollo |
| Autenticación | Supabase Auth (correo y contraseña) |
| Pagos | CoDi a través del API de pey; webhooks con `standardwebhooks` |
| Validación y QR | `zod`, `qrcode` |
| Pruebas | Vitest |

### Estructura

```text
src/
├─ app/
│  ├─ page.tsx                 # Portada
│  ├─ entrar/                  # Alta y entrada
│  ├─ app/                     # App con sesión: Mis retas, Perfil, nueva reta, tablero
│  ├─ pagar/[paymentId]/       # Página de pago de cada jugador (push + QR)
│  └─ api/
│     ├─ pey/route.ts          # Webhook de pey
│     └─ cron/reservations/    # Vencimientos y reenvíos
├─ lib/
│  ├─ pey/                     # Cliente, webhook, conciliación, cuentas
│  ├─ domain/                  # Reparto, estados, conceptos, CLABE
│  ├─ service/flow.ts          # Orquestación de cobros
│  └─ data/                    # Supabase o JSON local
supabase/migrations/           # 0001 a 0016
docs/pey-api.md                # Documentación de pey (copia de consulta)
```

---

## 🧪 Instrucciones para probar

> Versión para el campo «Instrucciones de prueba» del Portal (menos de 1000 palabras).

**Demo pública:** https://reta-completa.vercel.app

No hay credenciales compartidas: **cualquiera puede crear una cuenta** en segundos desde «Crear cuenta».

**Antes de empezar**

- Necesitas un celular con la app de un banco que tenga **CoDi activado** (para recibir las notificaciones de cobro) y una **CLABE propia** de 18 dígitos.
- Los cobros son reales por CoDi. En la demo viajan por montos mínimos aunque la pantalla muestre el precio de la cancha, y llegan a la cuenta de prueba de pey, que **no devuelve** los pagos.
- Para probar la reta completa necesitas al menos **un segundo celular** con CoDi para el amigo (puede ser el de otra persona del equipo o el tuyo con otro banco).

**Pasos**

1. Entra a la demo y toca **Crear cuenta**. Escribe nombre, correo y una contraseña de al menos 6 caracteres.
2. Toca **Armar una reta** y elige una cancha (por ejemplo, *Básquet Dummy 1*: $900 la hora, apartado de $250).
3. Elige día y hora.
4. Escribe el nombre del equipo, tu celular (10 dígitos, el que tiene CoDi) y tu CLABE. Solo se piden la primera vez.
5. Anota a la banda con el botón **+/−**: nombre y celular de cada amigo.
6. Toca **Ver cómo se reparte**. Verás la pantalla **Así se paga**: la cancha, cuánto paga cada quien (te cuenta a ti) y tu cierre. Como tu CLABE recién se registró, la opción «Que me paguen a mí» aparece bloqueada «en revisión» y queda elegida **«Que le paguen a…»** la cancha.
7. Toca **Apartar con $…**. Te llega una notificación CoDi al celular. Autorízala en la app de tu banco. Si no llega, en la pantalla del apartado puedes generar un **QR** y pagarlo desde la app del banco.
8. En segundos, la reta cambia sola a **apartada**: aparece un reloj de 60 minutos.
9. En el tablero toca **Enviar cobro** junto a cada amigo. A su celular le llega su cobro CoDi. También puedes abrir su tarjeta y compartir la página de pago con QR.
10. Cuando un amigo paga, su tarjeta cambia a **Ya pagado** y el contador sube (`2/3 ya pagaron`, por ejemplo).
11. Con el último pago la reta se **confirma** y te llega automáticamente el **cobro CoDi de cierre** por lo que te falta de tu parte. En **Cómo quedó** ves el detalle y un QR por si lo prefieres.
12. Paga el cierre. La reta queda **Lista para jugar** 🎉.

**Qué observar**

- La app reacciona sola a cada webhook de pey: el apartado deja la hora apartada, cada parte sube el contador y la última parte genera el cierre. Lo único que tocas es «Enviar cobro» a cada amigo.
- Si dejas pasar el reloj sin completar, la reta pasa a **Perdiste tu reserva**: la hora se libera, el apartado se queda como pena para la cancha y las partes pagadas quedan para reembolso.
- Si una notificación caduca (6 minutos), la app la reenvía sola o puedes pagar con el QR.
- En **Perfil** puedes ver el estado de tu CLABE (en revisión, activa o con error).

---

## 💻 Correr en local

Requisitos: **Node.js 22+**.

```bash
cp .env.example .env.local
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Sin configurar nada corre en **modo mock**: no llama a pey ni a Supabase, los datos viven en `.data/reta.json` y cada cobro tiene un botón **Simular pago** que firma un webhook de prueba y entra por el mismo handler que uno real. Los datos de ejemplo del modo mock están en [`src/lib/data/seed.ts`](src/lib/data/seed.ts).

```bash
npm test          # Vitest: reparto, estados, webhook, conciliación y cierre
npm run lint
npm run typecheck
npm run build
```

### Con Supabase y pey reales

1. Crea un proyecto de Supabase y aplica en orden las migraciones de [`supabase/migrations`](supabase/migrations) (`0001` a `0016`).
2. Pon `DATA_MODE=supabase` y las llaves públicas de Supabase.
3. Crea una API key en el portal de pey y configura el webhook hacia `{APP_URL}/api/pey`.
4. Pon `PEY_MODE=live`, `PEY_API_KEY` y `PEY_WEBHOOK_SECRET`.
5. Para no gastar mientras pruebas, usa `TEST_MODE=on`: cada cobro viaja por **$0.01** aunque la pantalla muestre el monto real.
6. En Vercel, configura `CRON_SECRET` para el cron de `vercel.json`.

---

## ⚙️ Variables de entorno

Todas están documentadas en [`.env.example`](.env.example). **Ningún secreto vive en el repositorio.**

| Variable | Para qué |
| --- | --- |
| `DATA_MODE` | `mock` (JSON local) o `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Proyecto de Supabase (llaves públicas) |
| `SUPABASE_SERVICE_ROLE_KEY` | Opcional. Sin ella, las escrituras del webhook usan funciones protegidas por el secreto del webhook |
| `PEY_MODE` | `mock` no llama a pey; `live` cobra de verdad |
| `PEY_API_KEY` | Bearer contra `https://api.pey.mx` (solo servidor) |
| `PEY_WEBHOOK_SECRET` | Secreto Standard Webhooks (`whsec_…`) para verificar los avisos |
| `PEY_DEMO_BANK_ACCOUNT_ID` | Opcional. Cuenta de pey que recibe los cobros mientras las canchas son de ejemplo |
| `PAYMENT_MODE` | Modo sugerido: `captain` o `direct`. La pantalla «Así se paga» decide por reta |
| `TEST_MODE` | `on` fuerza cada cobro a $0.01 |
| `DEMO_CHARGE_CENTS` | Opcional. Centavos fijos por cobro cuando `TEST_MODE` está apagado |
| `APP_URL` | Origen público, sin diagonal final |
| `CLAIM_WINDOW_SECONDS` | Tiempo para juntar al equipo. Default 3600 |
| `DEFAULT_DEPOSIT_CENTS` | Apartado sugerido. Default 20000 ($200) |
| `CRON_SECRET` | Bearer del cron `/api/cron/reservations` |
| `SESSION_SECRET` | Firma de la cookie en modo mock |

---

## 🔐 Seguridad y buenas prácticas

- La API key y el secreto del webhook solo existen en variables del servidor; nunca llegan al navegador ni al repositorio. Los logs ocultan el Bearer, el `whsec_`, la CLABE y todo menos los últimos 4 dígitos del celular.
- Las políticas **RLS** de Supabase limitan qué ve cada usuario; el navegador no puede marcar un pago. Las funciones de pagos `SECURITY DEFINER` no se exponen al rol público.
- La CLABE se valida con su dígito verificador antes de mandarla a pey.
- Los datos de ejemplo son ficticios: canchas «Dummy» con «Dirección dummy, no real».
- Los avisos por WhatsApp están en stub: se guarda el texto en la app, no se envía.

---

## 📦 Componentes previos y de terceros

Declaración conforme a la sección 9 de las Reglas del Hackatón México 2026.

**Construido durante el Hackatón (desde el 14 de noviembre de 2026).** El producto completo de este repositorio: la idea, el diseño, la app web, el modelo de datos y las migraciones, la integración con CoDi y el API de pey (cobros push y QR, webhooks, conciliación, registro de CLABE, reparto y cierre), la portada y las pruebas.

**Componentes previos del equipo.** El patrón del cliente HTTP de pey (`src/lib/pey/client.ts`: autenticación Bearer, timeout, manejo de errores, expiración mínima y verificación de webhooks Standard Webhooks) se basa en el que el equipo usó en sus proyectos *Pa' llevar* y *Cáele*.

**Terceros.**

| Componente | Uso | Licencia |
| --- | --- | --- |
| Next.js, React | Framework web | MIT |
| Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | Base de datos y autenticación | MIT |
| `standardwebhooks` | Verificación de firmas de webhooks | MIT |
| `qrcode` | Imagen de QR CoDi | MIT |
| `zod` | Validación | MIT |
| Tailwind CSS | Estilos | MIT |
| GSAP, `@gsap/react`, Motion | Animaciones de la portada | Licencia estándar de GSAP / MIT |
| Fluent Emoji (Microsoft) | Íconos en `public/emoji` | MIT ([`public/emoji/LICENSE`](public/emoji/LICENSE)) |
| Vitest, ESLint, TypeScript | Desarrollo y pruebas | MIT / Apache-2.0 |
| Vercel y Supabase | Hosting y base de datos | Servicios |
| API de pey | Cobros CoDi | Términos del API de pey |
| [`docs/pey-api.md`](docs/pey-api.md) | Copia de consulta de la documentación pública de pey (docs.pey.mx) | Contenido de pey |

Se usaron herramientas de IA para apoyar el desarrollo, el diseño y las ilustraciones de la portada.

---

## 📽️ Video de demostración

[Ver demo en Google Drive](https://drive.google.com/file/d/1wUyBs0T4u5TY4r247oaauNybgvpvsTWC/view?usp=sharing) (~2:42, cobro CoDi capitán + compañero, lado a lado).

---

## 👥 Equipo

La lista debe coincidir con la vinculada en el Portal del Hackatón.

- Mauricio Garcia Villanueva
- Santiago Rodriguez Murialdo
- Marco Randu Retana Vargas

---

<div align="center">

Hecho en México para el **Hackatón México 2026** 🇲🇽<br>
Reta Completa usa CoDi® a través del API de pey. No es un producto oficial de pey ni de Banco de México.

</div>
