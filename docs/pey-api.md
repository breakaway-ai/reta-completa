# API CoDi de pey — documentación completa

> Crawl de https://docs.pey.mx/ hecho el 2026-12-04 con el navegador (sitemap.xml, llms.txt y openapi.json).
> Versión de la API: **2026-10-20**. Base URL única: **`https://api.pey.mx`** (solo producción).
> Las páginas de guías, webhooks y tipos están en español tal como aparecen en el sitio. La referencia de endpoints (Parte 3) se generó del OpenAPI oficial (`https://docs.pey.mx/openapi.json`), cuyas descripciones están en inglés; las dejé literales para no perder precisión.
> Páginas omitidas por no tener contenido técnico: `/brand-assets/`, `/docs/tags/*` y los índices `/docs/category/*`.

## Índice

1. Resumen rápido (mío, no de pey)
2. Guías y conceptos (páginas del sitio)
   - Introducción a la API / autenticación
   - Crear una API key (incluye "Prueba en producción")
   - Configurar webhooks
   - Mostrar un QR CoDi (tutorial end to end)
3. Referencia de endpoints (11 endpoints)
4. Webhooks (introducción + 4 eventos)
5. Tipos compartidos
6. Changelog
7. Catálogo de códigos de error

---

## 1. Resumen rápido

| Qué | Cómo |
| --- | --- |
| Auth | Header `Authorization: Bearer <API_KEY>`. La key se crea en https://portal.pey.mx/developers |
| Entornos | Solo producción (`https://api.pey.mx`). Sandbox "próximamente"; pey recomienda probar en producción con $0.01 MXN |
| Cobro CoDi por QR | `POST /codi/qr` → `qrString` (lo conviertes en imagen QR) o `qrImage` base64 con `generateImage: true` |
| Cobro CoDi por push | `POST /codi/pn` con `phoneNumber` de 10 dígitos → llega notificación a la app bancaria del pagador |
| Link de pago (CoDi + tarjeta) | `POST /payment-link/create` → `url` alojada por pey (`app.pey.mx/payment-link/<id>`) |
| Confirmación | Webhooks firmados con Standard Webhooks: `codi.qr.payment_received`, `codi.pn.payment_received`, `payment_link.status_updated`, `bank.account.updated` |
| Consulta | `GET /transaction/{id}`, `GET /transaction/api-key`, `GET /transaction/codi/qr/{id}`, `GET /transaction/bank-account/{id}`, `GET /payment-link/{id}` |
| IDs | ULIDs (transacciones, links, cuentas). El `id` de un QR es el IDC de Banxico (10 caracteres hex), no un ULID |
| Moneda | MXN |
| Límites | 429 `CALL_LIMIT_REACHED` al alcanzar el límite de llamadas del periodo (no se publica el número) |

---

## 2. Guías y conceptos

<!-- Fuente: https://docs.pey.mx/docs/api/codi-api/ -->

### CoDi API (introducción)

Version: 2026-10-20

La API pública de pey para integrar CoDi. Con esta API puedes crear links de pago, generar códigos QR CoDi y notificaciones push CoDi, y consultar los detalles de links de pago y transacciones.

#### URL base

| Entorno | URL |
| --- | --- |
| Producción | `https://api.pey.mx` |

> **Consejo:** Te recomendamos probar tu integración directamente en producción con montos pequeños, como $0.01 MXN, para probar con bancos reales y ver el flujo de pago real. Pronto habrá un entorno de pruebas dedicado. Consulta [Prueba en producción](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/#test-in-production).

#### Authentication

- HTTP: Bearer Auth. API key enviada como Bearer token en el header Authorization.

| Security Scheme Type | http |
| --- | --- |
| HTTP Authorization Scheme | bearer |

Contacto: Ramón Orraca — ramon@pey.mx

Contexto adicional de `https://docs.pey.mx/llms.txt`:

- pey ofrece CoDi® (Banxico) y links de pago. Los links de pago aceptan CoDi y tarjeta (incluyendo Apple Pay y Google Pay).
- **CoDi®:** disponible vía QR CoDi, notificaciones push CoDi y links de pago. Requiere una cuenta bancaria mexicana registrada con Banxico.
- **Tarjetas:** crédito/débito, Apple Pay y Google Pay solo vía links de pago. Requiere una cuenta de pago `stripe` configurada en el portal.
- Sandbox "coming soon and almost ready". Las API keys `test` también "coming soon"; hoy solo hay keys `live`.
- Todas las páginas existen en español y en inglés (prefijo `/en/`).

---

<!-- Fuente: https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/ -->

### Crear una API key

Para comenzar, primero necesitas generar una API key en el [portal de pey](https://portal.pey.mx/).

#### 1. Crea un perfil

Entra a [portal.pey.mx](https://portal.pey.mx/) y crea un perfil. Si ya tienes un perfil, omite este paso.

#### 2. Agrega una cuenta de pago

Ve a la sección ["Finanzas"](https://portal.pey.mx/finance) del sitio y crea una cuenta de pago. Hay dos tipos de cuentas de pago:

|  | Descripción |
| --- | --- |
| `stripe` | Agrega tu información bancaria a través de nuestra integración con Stripe para recibir tarjetas, Apple Pay y Google Pay. |
| `codi` | Solo funciona con cuentas bancarias mexicanas, agregas directamente tu información bancaria existente para recibir pagos CoDi®. |

> **Aviso:** Registrar una cuenta bancaria tarda **5 días hábiles** en completarse el registro con Banxico.

> **Comienza a probar de inmediato:** Mientras se activa tu cuenta bancaria, puedes registrar la siguiente cuenta. Se activa **de inmediato**, así que puedes empezar a probar en producción el mismo día:
> - **CLABE:** `012180015826225713`
> - **Nombre:** Ramón Orraca Lascurain
>
> Los pagos enviados a esta cuenta no serán devueltos, así que solo prueba con montos pequeños como **$0.01 MXN**

> **Registra cuentas bancarias a través de la API:** También puedes registrar cuentas bancarias CoDi de forma programática con [Register Bank Account](https://docs.pey.mx/docs/api/register-bank-account/) y consultar su estado con [Get Bank Account](https://docs.pey.mx/docs/api/get-bank-account/). Envía el `id` de la cuenta como `bankAccountId` al crear un QR o una notificación push CoDi para recibir ese pago en ella.

#### 3. Crea una API key

Después de completar la configuración de tu cuenta de pago, ve a la sección [Desarrollador](https://portal.pey.mx/developers) del sitio. Se encuentra en la barra lateral.

Haz clic en el botón "Crear API Key" y asígnale un nombre. Se te pedirá vincular una de las cuentas de pago creadas previamente a tu API key.

> **Info:** Cada API key puede estar asociada a una cuenta de pago `codi` y a una `stripe` al mismo tiempo. Se requiere al menos una de las dos para crear la API key.

#### Prueba en producción

Te recomendamos probar tu integración directamente en producción. Así pruebas con bancos reales, recibes notificaciones CoDi® y webhooks reales, y ves exactamente el mismo flujo que vivirán tus clientes.

- **Usa montos pequeños.** Crea pagos por montos como **$0.01 MXN** para que probar no te cueste casi nada.
- **No esperes a tu cuenta bancaria.** Si tu propia cuenta aún se está activando, registra la cuenta bancaria de pruebas de arriba, que se activa de inmediato.

> **Nota:** Pronto tendremos un entorno de pruebas dedicado. Aun así, probar en producción seguirá siendo la forma más confiable de validar tu integración de principio a fin.

---

<!-- Fuente: https://docs.pey.mx/docs/tutorials/getting-started/set-up-webhooks/ -->

### Configurar webhooks

> **Info:** Algunas consideraciones importantes sobre nuestros webhooks:
> - Los webhooks están vinculados directamente a tu API key.
> - Una API key solo puede tener un webhook.
> - Usamos [Standard Webhooks](https://www.standardwebhooks.com/) para firmar las solicitudes.

> **Aviso:** Para seguir este tutorial necesitas una API key. Si aún no has creado una, revisa el tutorial Crear una API key.

#### 1. Configura un webhook

Ve a la sección [Desarrollador](https://portal.pey.mx/developers). Verás una lista con todas tus API keys. Haz clic en el ícono de engrane de la API key que quieres configurar.

Se abrirá una ventana emergente donde agregarás la URL que recibirá los webhooks. Agrega la URL y haz clic en el botón "Crear Webhook".

#### 2. Guarda el secreto del webhook

Una vez creado el webhook, verás el secreto que se usará para firmar las solicitudes. Guarda este secreto; lo necesitarás cuando crees tu endpoint de webhooks.

> **Info:** Puedes rotar el secreto del webhook en cualquier momento en la sección [Desarrollador](https://portal.pey.mx/developers), haciendo clic en el ícono de engrane de la API key.

#### 3. Crea tu endpoint de webhooks

Ahora estás listo para crear tu endpoint de webhooks. Para validar la firma del webhook recomendamos usar los [SDKs de Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks?tab=readme-ov-file#reference-implementations). Encontrarás más información sobre los webhooks en la sección 4 de este documento.

---

<!-- Fuente: https://docs.pey.mx/docs/tutorials/use-cases/display-codi-qr/ -->

### Mostrar un QR CoDi (tutorial)

Este tutorial muestra cómo crear un QR CoDi usando la API y mostrarlo como una imagen escaneable.

> **Aviso:** Necesitas una API key con una cuenta de pago `codi`.

#### 1. Crea un QR CoDi

Envía una solicitud POST al endpoint `/codi/qr`.

```python
import requests
import json

url = "https://api.pey.mx/codi/qr"

payload = json.dumps({
  "amount": 150,
  "concept": "Order #9423",
  "expiration": 0,
  "numRef": "9423"
})

headers = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'Authorization': 'Bearer <your-api-key>'
}

response = requests.request("POST", url, headers=headers, data=payload)
```

> **Tip:**
> - Con `"amount": 0`, el pagador escribe el monto en su app bancaria.
> - Un QR se puede pagar más de una vez mientras no haya expirado. Con `"expiration": 0`, nunca expira.

La respuesta contendrá el `qrString` que necesitas codificar en una imagen QR:

```json
{
    "id": "35f8361d2b",
    "qrString": "{\"TYP\":20,\"v\":{\"DEV\":\"29442719514356328159/0\"},\"ic\":{\"IDC\":\"35f8361d2b\",\"SER\":996909821,\"ENC\":\"p1+9ZlUiJWYlrCqtWbwHPiHjFKvgZmsdl7tGXzjxzN70SOyCr+efacdJeCyzfm0M+WW5TGq0wfKmhiYGjBo3Z6Ty95jNlnwL0mCKOzKUn8pYM2zCV6y3viWSHyX6oURLc6SGK1/A9+bS71ctkfxMHEKaZoUpndPbSJJ1meTCkSkoi+e67J83yjpuX33afYGdCboEvfUp5mxjFv9df1s+/IcnnPV5loGTnRZBoZJZg3Z3x2GSN8oYipDXA1oFYLdR00kmMLpPhpJo6zWrBrqvhIh1/NDw5bqYTrLca5nCI/A=\"},\"CRY\":\"r5pqoWD6NVO/UsuQKuGDZMwmsXfXBbzk2xP0dAJYV84=\"}"
}
```

> **Info:** Si usaste el parámetro `generateImage` y quieres visualizar el `qrImage` en base64 directamente en línea, te recomendamos usar [base64.guru](https://base64.guru/converter/decode/file).

#### 2. Genera la imagen del QR

Usa el `qrString` de la respuesta para generar una imagen QR escaneable. Instala la librería [qrcode](https://pypi.org/project/qrcode/):

```bash
pip install qrcode
```

Después genera la imagen:

```python
import qrcode

response_body = response.json()
qr_string = response_body['qrString']

qr = qrcode.QRCode(
    version=None,
    error_correction=qrcode.constants.ERROR_CORRECT_M,
    box_size=10,
    border=4,
)

qr.add_data(qr_string)
qr.make(fit=True)

img = qr.make_image(fill_color="black", back_color="white")
img.save("codi-qr.png")
```

La imagen guardada puede escanearse desde cualquier app bancaria compatible con CoDi para completar el pago.

#### 3. Recibe la notificación del pago

Una vez que el QR se escanea y el pago se completa, recibirás un evento de webhook `codi.qr.payment_received` (ver sección 4).

---

## 3. Referencia de endpoints

Fuente: `https://docs.pey.mx/openapi.json` y páginas `https://docs.pey.mx/docs/api/*`. Todos los endpoints requieren `Authorization: Bearer <API_KEY>`.

| Método | Ruta | Página |
| --- | --- | --- |
| POST | `/codi/qr` | https://docs.pey.mx/docs/api/create-qr/ |
| POST | `/codi/pn` | https://docs.pey.mx/docs/api/create-push-notification/ |
| POST | `/bank-account` | https://docs.pey.mx/docs/api/register-bank-account/ |
| GET | `/bank-account/{id}` | https://docs.pey.mx/docs/api/get-bank-account/ |
| POST | `/payment-link/create` | https://docs.pey.mx/docs/api/create-payment-link/ |
| POST | `/payment-link/update` | https://docs.pey.mx/docs/api/update-payment-link/ |
| GET | `/payment-link/{id}` | https://docs.pey.mx/docs/api/get-payment-link/ |
| GET | `/transaction/{id}` | https://docs.pey.mx/docs/api/get-transaction/ |
| GET | `/transaction/api-key` | https://docs.pey.mx/docs/api/get-api-key-transactions/ |
| GET | `/transaction/bank-account/{id}` | https://docs.pey.mx/docs/api/get-bank-account-transactions/ |
| GET | `/transaction/codi/qr/{id}` | https://docs.pey.mx/docs/api/get-co-di-qr-transactions/ |

Todos los errores tienen la forma:

```json
{ "error": { "message": "string", "type": "STRING_ENUM", "requestId": "string" } }
```

Errores comunes a casi todos los endpoints (no los repito abajo salvo cuando cambian):

- **429** — Too many requests - API call limit reached for the current period. `CALL_LIMIT_REACHED` — "API call limit reached for the current period"
- **500** — Internal server error. `INTERNAL_SERVER_ERROR` (mensaje específico por endpoint; también "Error getting request ID" con `requestId: null`)
- **503** — Service unavailable - The endpoint is temporarily under maintenance. `SERVICE_UNAVAILABLE`, `FLAGS_UNAVAILABLE` — "This endpoint is under maintenance, please try again later" (documentado en `/codi/qr`, `/codi/pn`, `/bank-account`, `/bank-account/{id}`, `/transaction/bank-account/{id}`)

---

### POST /codi/qr — Create QR

Fuente: https://docs.pey.mx/docs/api/create-qr/

Creates a new CoDi QR code via Banxico to receive CoDi payments.

**Body (application/json):**

| Campo | Tipo | Req. | Descripción |
| --- | --- | --- | --- |
| `amount` | number | sí | The amount for the QR code in MXN (Mexican Peso). Must be greater than or equal to 0. Use 0 to let the payer enter the amount when scanning the QR. _(minimum `0`)_ |
| `concept` | string |  | The concept shown to the payer. Maximum 40 characters. |
| `expiration` | integer |  | Expiration time in seconds. Use 0 for no expiration. Minimum value when set is 360 (6 minutes). The QR can be paid more than once until it expires. _(default `0`, minimum `0`)_ |
| `numRef` | string |  | Numeric reference for the QR code, from 1 to 7 digits. Defaults to "0". _(default `"0"`, maxLength `7`, pattern `^[0-9]{1,7}$`)_ |
| `generateImage` | boolean |  | When true, the response includes qrImage: the QR rendered as a base64-encoded PNG. Generating the image can make the endpoint respond more slowly; if your integration needs faster responses, we recommend building the QR client-side from qrString. _(default `false`)_ |
| `bankAccountId` | string |  | Pey identifier (ULID) of the bank account that will receive the payment, registered through Register Bank Account. The account must have `codiStatus: ACTIVE`. When omitted, the payment goes to the CoDi payment account linked to your API key. |
| `metadata` | object |  | Optional set of key/value pairs to attach custom data to the QR. Up to 50 pairs; keys up to 40 characters; values up to 500 characters. Values must be scalar (string, number, boolean, or null) - nested objects and arrays are not allowed. All values are stored and returned as strings (e.g. "123", "false", "null"). _(maxProperties `50`)_ |

Ejemplo de solicitud:

```json
{
  "amount": 150,
  "concept": "Order #12345",
  "expiration": 600,
  "numRef": "1234567"
}
```

**Respuestas:**

- **201** — CoDi QR created successfully

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Unique identifier (IDC) for the created CoDi QR, assigned by Banxico |
| `qrString` | string | The QR payload string to encode into a QR image |
| `qrImage` | string\|null | The QR rendered as a base64-encoded PNG (image/png). Only present when generateImage is true; null if the image could not be generated (the QR is still created). _(format `byte`)_ |

```json
{
  "id": "AB12CD34EF",
  "qrString": "{\"TYP\":1,\"v\":\"01\",\"ic\":0,\"IDC\":\"AB12CD34EF\"}",
  "qrImage": "iVBORw0KGgoAAAANSUhEUgAAAooAAAKKAQAAAACq/MUfAAAC..."
}
```

- **400** — Bad request - Invalid parameters, missing fields, or validation error. `error.type`: `INVALID_REQUEST`, `PEY_CONSISTENCY_ERROR`, `INVALID_STATE`, `INVALID_AMOUNT`, `INVALID_PARAMETER`
  - invalidAmount: `INVALID_AMOUNT` — "Amount must be a number greater than or equal to 0"
  - invalidExpiration: `INVALID_PARAMETER` — "Expiration must be 0 (no expiration) or at least 360 seconds (6 minutes)"
  - codiNotEnabled: `INVALID_STATE` — "API key does not have CoDi enabled"
  - missingBankAccount: `PEY_CONSISTENCY_ERROR` — "Missing bankAccountId in API key"
  - invalidRequest: `INVALID_REQUEST` — "Invalid JSON body"
- **429**, **503** — comunes. **500** — "Error creating CoDi QR"

---

### POST /codi/pn — Create Push Notification

Fuente: https://docs.pey.mx/docs/api/create-push-notification/

Sends a CoDi push notification to a phone number via Banxico to request a payment.

**Body (application/json):**

| Campo | Tipo | Req. | Descripción |
| --- | --- | --- | --- |
| `amount` | number | sí | The amount to charge in MXN (Mexican Peso). Must be greater than 0 and up to 1,000,000. _(maximum `1000000`)_ |
| `phoneNumber` | string | sí | The 10-digit phone number of the payer to send the push notification to. _(pattern `^[0-9]{10}$`)_ |
| `concept` | string |  | The concept shown to the payer. |
| `expiration` | integer |  | Expiration time for the push notification in seconds. Defaults to 360 (6 minutes) if not provided. Must be greater than or equal to 360. _(default `360`, minimum `360`)_ |
| `numRef` | string |  | Numeric reference for the payment. Must be up to 7 digits (digits only). _(default `"0"`, pattern `^[0-9]{1,7}$`)_ |
| `bankAccountId` | string |  | Pey identifier (ULID) of the bank account that will receive the payment. The account must have `codiStatus: ACTIVE`. When omitted, the payment goes to the CoDi payment account linked to your API key. |
| `metadata` | object |  | Same rules as in `/codi/qr` (up to 50 scalar pairs; keys ≤40 chars; values ≤500 chars; returned as strings). |

Ejemplo de solicitud:

```json
{
  "amount": 150,
  "phoneNumber": "5512345678",
  "concept": "Order #12345",
  "expiration": 360,
  "numRef": "1234567"
}
```

**Respuestas:**

- **200** — CoDi push notification sent successfully

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `transactionId` | string | Internal transaction ID (ULID) to track the payment status |
| `codiId` | string | CoDi folio assigned by Banxico (20-digit identifier) |

```json
{
  "transactionId": "01J5KXYZ1234567890ABCD",
  "codiId": "12345678901234567890"
}
```

- **400** — `error.type`: `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS`, `INVALID_PARAMETER`, `INVALID_AMOUNT`, `INVALID_STATE`, `PEY_CONSISTENCY_ERROR`, `BAD_REQUEST`
  - missingPhone: `INCOMPLETE_PARAMETERS` — "Missing phoneNumber"
  - invalidPhone: `INVALID_PARAMETER` — "phoneNumber must be a 10-digit string"
  - invalidAmount: `INVALID_AMOUNT` — "Amount must be a number greater than 0"
  - codiNotEnabled: `INVALID_STATE` — "API key does not have CoDi enabled"
- **429**, **503** — comunes. **500** — "Error creating CoDi push notification"

---

### POST /bank-account — Register Bank Account

Fuente: https://docs.pey.mx/docs/api/register-bank-account/

Registers a bank account (CLABE) under your API key so it can receive CoDi payments. The account is created with `codiStatus: PENDING`; Pey registers it with Banxico and updates the status to `ACTIVE` once it can receive payments, which takes up to 5 business days. Use Get Bank Account to check the status, or listen for the Bank Account Updated webhook, which is sent when the account becomes `ACTIVE`. Once the account is `ACTIVE`, pass its `id` as `bankAccountId` when creating a CoDi QR or push notification.

**Body (application/json):**

| Campo | Tipo | Req. | Descripción |
| --- | --- | --- | --- |
| `alias` | string | sí | Friendly alias for the bank account. _(minLength `1`, maxLength `255`)_ |
| `name` | string | sí | Full legal name of the account holder (individual or legal entity). _(minLength `1`, maxLength `255`)_ |
| `clabe` | string | sí | 18-digit CLABE. The check digit must be valid and the bank must have CoDi enabled. _(pattern `^[0-9]{18}$`)_ |
| `entity` | string (`BUSINESS`, `PERSON`) | sí | Type of entity that owns the account. |
| `taxId` | string |  | Optional. RFC of the account holder: 12 characters for a business, 13 for a person. _(minLength `12`, maxLength `13`)_ |

```json
{
  "alias": "BBVA",
  "name": "Pagos con Pey S.A. de C.V.",
  "clabe": "012180001234567899",
  "entity": "BUSINESS"
}
```

**Respuestas:**

- **200** — Bank account registered successfully

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Pey identifier (ULID) of the bank account |
| `codiStatus` | string (`PENDING`, `PROCESSING`, `ACTIVE`, `ERROR`) | CoDi registration status. New accounts start as `PENDING`. |

```json
{ "id": "01JBAVWE4NS5TGXHWGMX3KH23Q", "codiStatus": "PENDING" }
```

- **400** — `error.type`: `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS`, `INVALID_PARAMETER`, `INVALID_CLABE`
  - missingFields: `INCOMPLETE_PARAMETERS` — "Missing alias, clabe in request"
  - invalidClabe: `INVALID_CLABE` — "clabe is not valid"
  - invalidEntity: `INVALID_PARAMETER` — "entity must be "BUSINESS" or "PERSON""
- **429**, **503** — comunes. **500** — "Error creating bank account"

---

### GET /bank-account/{id} — Get Bank Account

Fuente: https://docs.pey.mx/docs/api/get-bank-account/

Retrieves a bank account registered through Register Bank Account and its CoDi registration status. Use it to check when a `PENDING` account becomes `ACTIVE` and can be used as `bankAccountId` in payment requests. You can only retrieve bank accounts registered with your API key; accounts that do not exist or belong to another API key return a 404.

**Parámetros:** `id` (path, string, requerido) — Pey identifier (ULID) of the bank account.

**Respuestas:**

- **200** — Bank account retrieved successfully. Campos: `id`, `alias`, `name`, `clabe`, `entity` (`BUSINESS`/`PERSON`), `taxId` (solo si se dio), `codiStatus` (`PENDING`/`PROCESSING`/`ACTIVE`/`ERROR`; only `ACTIVE` accounts can receive payments), `errorMessage` (solo con `ERROR`), `dateCreated` (Unix seg). Ver tipo "Cuenta bancaria" en la sección 5.

```json
{
  "id": "01JBAVWE4NS5TGXHWGMX3KH23Q",
  "alias": "BBVA",
  "name": "Pagos con Pey S.A. de C.V.",
  "clabe": "012180001234567899",
  "entity": "BUSINESS",
  "taxId": "XAXX010101000",
  "codiStatus": "ACTIVE",
  "dateCreated": 1760000000
}
```

- **400** — `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS` — "Missing bank account ID in path"
- **404** — `BANK_ACCOUNT_NOT_FOUND` — "Bank Account not found" (no existe o pertenece a otra API key)
- **429**, **503** — comunes. **500** — "Error retrieving Bank Account information"

---

### POST /payment-link/create — Create Payment Link

Fuente: https://docs.pey.mx/docs/api/create-payment-link/

Creates a new payment link for processing payments. The payment link allows customers to complete payments and redirects them to the specified URLs upon completion or cancellation. (Acepta CoDi y tarjeta/Apple Pay/Google Pay según las cuentas de pago ligadas a la API key.)

**Body (application/json):**

| Campo | Tipo | Req. | Descripción |
| --- | --- | --- | --- |
| `amount` | number | sí | The amount for the payment link in MXN (Mexican Peso). Must be greater than 0. |
| `successUrl` | string | sí | The URL to redirect the customer to after a successful payment. Must use HTTPS. _(format `uri`)_ |
| `backUrl` | string | sí | The URL to redirect the customer to if they cancel or go back from the payment page. Must use HTTPS. _(format `uri`)_ |
| `hasTip` | boolean |  | Whether to enable tipping functionality on the payment page. Defaults to false. |
| `clientReferenceId` | string |  | A custom reference ID provided by the client for tracking purposes. Max 255 characters. |
| `metadata` | object |  | Same rules as in `/codi/qr` (up to 50 scalar pairs; returned as strings). |
| `isMultiplePayments` | boolean |  | Whether this payment link accepts multiple partial payments. Defaults to false. |

```json
{
  "amount": 100,
  "successUrl": "https://example.com/success",
  "backUrl": "https://example.com/cancel",
  "hasTip": false,
  "clientReferenceId": "order-12345",
  "isMultiplePayments": false
}
```

**Respuestas:**

- **200** — Payment link created successfully. `id` (ULID), `url` (URL donde el cliente paga).

```json
{
  "id": "01HXYZ1234567890ABCDEFGH",
  "url": "https://app.pey.mx/payment-link/01HXYZ1234567890ABCDEFGH"
}
```

- **400** — `error.type`: `AUTH_ERROR`, `PEY_CONSISTENCY_ERROR`, `REQUEST_PARSING_ERROR`, `INCOMPLETE_PARAMETERS`, `INVALID_URL`, `INVALID_AMOUNT`, `INVALID_HAS_TIP`, `INVALID_CLIENT_REFERENCE_ID`
  - missingFields: `INCOMPLETE_PARAMETERS` — "Missing amount, successUrl or backUrl in request."
  - invalidUrl: `INVALID_URL` — "Success URL and back URL must use HTTPS"
  - invalidAmount: `INVALID_AMOUNT` — "Amount must be greater than 0"
  - authError: `AUTH_ERROR` — "Error getting auth information"
  - parseError: `REQUEST_PARSING_ERROR` — "Error parsing request body"
  - missingApiKeyId: `PEY_CONSISTENCY_ERROR` — "Missing apiKeyId in auth information"
  - missingBankAccount: `PEY_CONSISTENCY_ERROR` — "Missing bankAccountId or stripeAccountId in auth information"
  - invalidHasTip: `INVALID_HAS_TIP` — "Tip must be a boolean"
  - invalidClientReferenceId: `INVALID_CLIENT_REFERENCE_ID` — "Client reference ID must be a string and up to 255 characters"
- **429** — común. **500** — "Error generating required resources", "Error creating payment link", "Error getting request ID"

---

### POST /payment-link/update — Update Payment Link

Fuente: https://docs.pey.mx/docs/api/update-payment-link/

Updates the amount of an existing payment link. Only the `amount` field can be changed; no other attributes of the payment link may be modified. You can only update payment links that were created with your API key, and only while the payment link's status is `PENDING`. Once a payment link has moved past `PENDING` (for example, once a payment has started processing or completed), the amount can no longer be changed.

**Body (application/json):**

| Campo | Tipo | Req. | Descripción |
| --- | --- | --- | --- |
| `paymentLinkId` | string | sí | The unique identifier (ULID) of the payment link to update. |
| `amount` | number | sí | The new amount in MXN. Must be greater than 0. Values with more than 2 decimal places are rounded to 2 decimal places (round-half-up) before being stored. |

```json
{ "paymentLinkId": "01HXYZ1234567890ABCDEFGH", "amount": 150 }
```

**Respuestas:**

- **200** — `{ "id": "01HXYZ1234567890ABCDEFGH", "amount": 150 }`
- **400** — `error.type`: `INVALID_REQUEST`, `REQUEST_PARSING_ERROR`, `INCOMPLETE_PARAMETERS`, `INVALID_PARAMETER`, `INVALID_AMOUNT`
  - missingFields: `INCOMPLETE_PARAMETERS` — "Missing paymentLinkId or amount in request."
  - unexpectedField: `INVALID_PARAMETER` — "Only paymentLinkId and amount may be provided; unexpected field(s): successUrl"
  - invalidAmount: `INVALID_AMOUNT` — "Amount must be greater than 0"
  - invalidRequest: `INVALID_REQUEST` — "['apiKeyId not included in request']"
  - notAnObject: `REQUEST_PARSING_ERROR` — "Request body must be a JSON object"
- **403** — `FORBIDDEN` — "You do not have permission to update this payment link"
- **404** — `NOT_FOUND` — "Payment link not found"
- **409** — `PAYMENT_LINK_NOT_PENDING` — "Payment link is not pending and can no longer be updated"; `CONCURRENT_UPDATE` — "Payment link is no longer pending, or you do not have permission to update it"
- **429** — común. **500** — "Error retrieving payment link", "Error updating payment link"

---

### GET /payment-link/{id} — Get Payment Link

Fuente: https://docs.pey.mx/docs/api/get-payment-link/

Retrieves the details of an existing payment link. You can only retrieve payment links that were created with your API key.

**Parámetros:** `id` (path, string, requerido) — ULID del link de pago.

**200 — campos:**

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | ULID del link |
| `amount` | number | Monto en MXN |
| `status` | string (`PENDING`, `PROCESSING`, `PAID`, `PARTIAL`) | Estado actual |
| `successUrl` / `backUrl` | string (uri) | URLs de redirección |
| `hasTip` | boolean | Si tiene propina habilitada |
| `paymentMethods` | array<string> | Métodos disponibles (p. ej. `CODI`, `CARD`) |
| `dateCreated` | integer | Unix timestamp de creación |
| `clientReferenceId` | string | Referencia del cliente (si se dio) |
| `metadata` | object | Pares clave/valor (si se dieron); valores como strings |
| `isMultiplePayments` | boolean | Si acepta pagos parciales múltiples |
| `remainingAmount` | number | Monto restante por pagar en MXN _(min 0)_ |
| `transactionCount` | integer | Número de transacciones pagadas |
| `transactions` | array | Lista de Objetos de transacción (ver sección 5). En `amountBreakdown` solo se incluyen componentes distintos de 0 |

```json
{
  "id": "01KRFJJYPMP24MF3EFX1043RNC",
  "amount": 100,
  "status": "PAID",
  "successUrl": "https://pey.mx/",
  "backUrl": "https://docs.pey.mx/cancel",
  "hasTip": true,
  "paymentMethods": ["CODI", "CARD"],
  "dateCreated": 1778639272,
  "clientReferenceId": "order-12345",
  "metadata": { "orderId": "12345", "customerEmail": "customer@example.com", "isGift": "false" },
  "isMultiplePayments": false,
  "remainingAmount": 0,
  "transactionCount": 1,
  "transactions": [
    {
      "transactionId": "01KRFJKXPJ543PN80P9BJQKGFX",
      "paymentMethod": "CARD",
      "datePaid": 1778639309,
      "amount": 118.5,
      "amountBreakdown": { "base": 100, "tip": 15, "fee": 3.5 },
      "applicationFee": 9.25,
      "metadata": { "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" } }
    }
  ]
}
```

- **400** — `AUTH_ERROR` ("Error getting auth information"), `PEY_CONSISTENCY_ERROR` ("Missing apiKeyId in auth information"), `INCOMPLETE_PARAMETERS` ("Missing payment link ID in path")
- **403** — `FORBIDDEN` — "You do not have permission to access this payment link"
- **404** — `NOT_FOUND` — "Payment link not found"
- **429** — común. **500** — "Error retrieving payment link", "Error getting request ID"

---

### GET /transaction/{id} — Get Transaction

Fuente: https://docs.pey.mx/docs/api/get-transaction/

Retrieves the details of a transaction. You can only retrieve transactions received through your API key. Transactions that do not exist or that belong to another API key return a 404. A CoDi QR is not a transaction: to retrieve the transactions of a CoDi QR, use Get CoDi QR Transactions.

**Parámetros:** `id` (path, string, requerido) — ULID de la transacción.

**200 — campos (recurso de transacción completo):**

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | ULID de la transacción |
| `status` | string (`PENDING`, `PAID`) | Estado actual |
| `amount` | number | Monto total en MXN |
| `amountBreakdown` | object | `base`, `tip`, `fee` (fee = comisión cobrada al pagador) |
| `currency` | string | Código ISO 4217 |
| `paymentMethod` | string (`CARD`, `CODI`) | Método de pago |
| `payableType` | string (`PAYMENT_LINK`, `API_CODI_QR`, `API_CODI_PN`) | Tipo de recurso pagado |
| `payableId` | string | ID del recurso pagado, si aplica |
| `description` | string | Descripción/concepto, si aplica |
| `applicationFee` | number | Comisión de aplicación, si aplica |
| `dateCreated` | integer | Unix timestamp de creación |
| `datePaid` | integer | Unix timestamp de pago (solo si ya se pagó) |
| `metadata` | object | Ver "Respuesta de metadata" (sección 5) |

```json
{
  "id": "01HXYZTXN1234567890ABCDE00",
  "status": "PAID",
  "amount": 102.5,
  "amountBreakdown": { "base": 100, "tip": 0, "fee": 2.5 },
  "currency": "MXN",
  "paymentMethod": "CODI",
  "payableType": "API_CODI_PN",
  "payableId": "01HXYZ1234567890ABCDEFGH00",
  "applicationFee": 7.5,
  "dateCreated": 1704067200,
  "datePaid": 1704067260,
  "metadata": {
    "clabe": "000000000000000000",
    "bankCode": 40012,
    "accountType": 40,
    "description": "Pago en Tacos Pey",
    "trackingKey": "0192191042",
    "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" }
  }
}
```

- **400** — `INVALID_REQUEST` ("['apiKeyId not included in request']"), `INCOMPLETE_PARAMETERS` ("Missing transaction ID in path")
- **404** — `NOT_FOUND` — "Transaction not found"
- **429** — común. **500** — "Error retrieving transaction"

---

### GET /transaction/api-key — Get API Key Transactions

Fuente: https://docs.pey.mx/docs/api/get-api-key-transactions/

Retrieves the details of all transactions received by your API key, 80 per page. The API key is identified from the `Authorization` header, so no identifier is required. If there are more transactions, use the `nextToken` from the response to retrieve the next page.

**Parámetros:** `nextToken` (query, string, opcional) — Pagination token returned by a previous request. Omit it to retrieve the first page.

**200:** `items` (hasta 80 transacciones, más recientes primero; mismos campos que Get Transaction) y `nextToken` (string | null; null cuando no hay más).

```json
{
  "items": [
    {
      "id": "01HXYZTXN1234567890ABCDE00",
      "status": "PAID",
      "amount": 100,
      "amountBreakdown": { "base": 100 },
      "currency": "MXN",
      "paymentMethod": "CARD",
      "payableType": "PAYMENT_LINK",
      "payableId": "01HXYZ1234567890ABCDEFGH00",
      "applicationFee": 7.5,
      "dateCreated": 1704067200,
      "datePaid": 1704067260,
      "metadata": { "externalMetadata": { "orderId": "12345" } }
    }
  ],
  "nextToken": "eyJQSyI6ICJUWE4jMDFIWFlaVFhOMTIzNDU2Nzg5MEFCQ0RFMDAiLCAi..."
}
```

- **400** — `INVALID_REQUEST` ("['apiKeyId not included in request']"), `INVALID_PARAMETERS` ("Invalid nextToken")
- **429** — común. **500** — "Error querying transactions"

---

### GET /transaction/bank-account/{id} — Get Bank Account Transactions

Fuente: https://docs.pey.mx/docs/api/get-bank-account-transactions/

Retrieves the paid transactions received by a bank account registered through Register Bank Account, 80 per page and newest first. This includes the CoDi QR and CoDi push notification transactions that were created with that `bankAccountId`. If there are more transactions, use the `nextToken` from the response to retrieve the next page. You can only retrieve transactions of bank accounts registered with your API key; accounts that do not exist or belong to another API key return a 404.

**Parámetros:** `id` (path, requerido) — ULID de la cuenta bancaria; `nextToken` (query, opcional).

**200:** `items` (hasta 80, solo `status: PAID`, `paymentMethod: CODI`, `payableType`: `API_CODI_QR` o `API_CODI_PN`; resto de campos igual que Get Transaction; `metadata.externalMetadata` = pares que mandaste al crear el QR/push) y `nextToken`.

```json
{
  "items": [
    {
      "id": "01HXYZTXN1234567890ABCDE00",
      "status": "PAID",
      "amount": 100,
      "amountBreakdown": { "base": 100 },
      "currency": "MXN",
      "paymentMethod": "CODI",
      "payableType": "API_CODI_QR",
      "payableId": "AB12CD34EF",
      "applicationFee": 7.5,
      "dateCreated": 1704067200,
      "datePaid": 1704067260,
      "metadata": { "externalMetadata": { "orderId": "12345" } }
    }
  ],
  "nextToken": "eyJQSyI6ICJUWE4jMDFIWFlaVFhOMTIzNDU2Nzg5MEFCQ0RFMDAiLCAi..."
}
```

- **400** — `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS` ("Missing bank account ID in path"), `INVALID_PARAMETERS` ("Invalid nextToken")
- **404** — `BANK_ACCOUNT_NOT_FOUND` — "Bank Account not found"
- **429**, **503** — comunes. **500** — "Error querying transactions"

---

### GET /transaction/codi/qr/{id} — Get CoDi QR Transactions

Fuente: https://docs.pey.mx/docs/api/get-co-di-qr-transactions/

Retrieves the details of the transactions of a CoDi QR code, 20 per page. You can only retrieve transactions of CoDi QR codes created with your API key. If there are more transactions, use the `nextToken` from the response to retrieve the next page. CoDi QR codes that do not exist or that belong to another API key return a 404.

**Parámetros:** `id` (path, requerido) — The identifier (IDC) of the CoDi QR; `nextToken` (query, opcional).

**200:** `items` (hasta 20, más recientes primero): `id`, `status` (`PENDING`/`PAID`), `amount`, `amountBreakdown`, `currency`, `paymentMethod` (`CODI`), `description` (concepto del QR), `applicationFee`, `dateCreated`, `datePaid`, `metadata`; y `nextToken`.

```json
{
  "items": [
    {
      "id": "01HXYZTXN1234567890ABCDE00",
      "status": "PAID",
      "amount": 100,
      "amountBreakdown": { "base": 100 },
      "currency": "MXN",
      "paymentMethod": "CODI",
      "description": "Pago de servicio",
      "dateCreated": 1704067200,
      "datePaid": 1704067200,
      "metadata": {
        "clabe": "000000000000000000",
        "bankCode": 40012,
        "accountType": 40,
        "description": "Pago de servicio",
        "trackingKey": "0192191042",
        "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" }
      }
    }
  ],
  "nextToken": "eyJQSyI6ICJUWE4jMDFIWFlaVFhOMTIzNDU2Nzg5MEFCQ0RFMDAiLCAi..."
}
```

- **400** — `INVALID_REQUEST`, `INCOMPLETE_PARAMETERS` ("Missing CoDi QR ID in path"), `INVALID_PARAMETERS` ("Invalid nextToken")
- **404** — `NOT_FOUND` — "CoDi QR not found"
- **429** — común. **500** — "Error querying transactions"

---

## 4. Webhooks

<!-- Fuente: https://docs.pey.mx/docs/webhooks/introduction/ -->

### Webhooks (introducción)

Los webhooks te permiten recibir notificaciones en tiempo real cuando ocurren eventos en tu cuenta de pey. En lugar de consultar nuestra API periódicamente en busca de actualizaciones, los webhooks envían los datos a tu servidor conforme suceden los eventos.

#### Autenticación

Usamos [Standard Webhooks](https://www.standardwebhooks.com/) para firmar todas las solicitudes. Esto garantiza que puedas verificar la autenticidad de los webhooks entrantes y confiar en que provienen de pey.

Para validar las firmas de los webhooks, recomendamos usar los [SDKs oficiales de Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks?tab=readme-ov-file#reference-implementations), disponibles para varios lenguajes de programación.

#### Ejemplo de validación

Ejemplo en Python usando AWS Lambda invocada desde AWS API Gateway:

```python
import json
from standardwebhooks.webhooks import Webhook

def handler(event, context):
    try:
        headers = event.get('headers', {})
        webhook_id = headers.get('webhook-id', None) # TODO: Esta es la clave de idempotencia, puedes usarla para deduplicar solicitudes
        body = json.loads(event['body'])
    except Exception as e:
        print(f'Error parsing request info: {str(e)}')
        return { "statusCode": 400, "body": json.dumps({"message": f"Error parsing request info: {str(e)}"}) }

    try:
        webhook_secret = "whsec_123456789" # TODO: No pongas tu secreto en el código, obtenlo de una variable de entorno o de un gestor de secretos
        wh = Webhook(webhook_secret) # Inicializa el validador de webhooks con tu secreto
        wh.verify(event['body'], headers)  # Pasa el cuerpo como string sin procesar, no el body parseado

        print(f"Webhook validated successfully: {webhook_id}")
        return { "statusCode": 200 }
    except Exception as e:
        print(f"Error validating webhook: {e}")
        return { "statusCode": 500, "body": json.dumps({"message": f"Error validating webhook: {e}"}) }
```

#### Historial de entregas de webhooks

Puedes ver el historial de entregas de tus webhooks en la sección [Desarrollador](https://portal.pey.mx/developers). Haz clic en el ícono de engrane de la API key y luego en el botón "Webhook Logs".

Verás todos los intentos de entrega que se han hecho a tu endpoint, el payload que enviamos, la respuesta que recibimos de tu endpoint y otra información relevante.

(Nota de llms.txt: la página en inglés menciona además "current limitations"; la versión en español publicada no lista limitaciones adicionales.)

---

<!-- Fuente: https://docs.pey.mx/docs/webhooks/codi/qr/ -->

### Pago de QR CoDi recibido — `codi.qr.payment_received`

Este webhook se dispara cuando se recibe un pago en un QR CoDi creado a través de la API.

> **Info:** Cualquier QR, con o sin `amount`, se puede pagar más de una vez mientras no haya expirado. Cada pago envía su propio evento con un `transactionId` distinto.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `amount` | number | El monto recibido en MXN (pesos mexicanos) |
| `apiKeyId` | string | El ID de la API key asociada a este webhook |
| `bankAccountId` | string | Identificador de Pey (ULID) de la cuenta bancaria que recibió el pago. Solo está presente cuando se envió `bankAccountId` al crear el QR |
| `codiQrId` | string | El identificador del QR CoDi (IDC) asignado por Banxico |
| `concept` | string | El concepto que se muestra al pagador |
| `datePaid` | number | Marca de tiempo Unix en segundos de cuándo se completó el pago |
| `metadata` | object | Información adicional de la transacción. Ver Respuesta de metadata |
| `numRef` | string | El número de referencia asignado a Banxico |
| `transactionId` | string | Identificador único (ULID) de la transacción |
| `type` | string | El tipo de evento (`codi.qr.payment_received`) |

```json
{
  "amount": 150,
  "apiKeyId": "01M3QMMR6X9CBVDY1SF3G8QWNW",
  "bankAccountId": "01JBAVWE4NS5TGXHWGMX3KH23Q",
  "codiQrId": "35a13c183a",
  "concept": "(dev) Order 345",
  "datePaid": 1790724818,
  "metadata": {
    "clabe": "000000000000000000",
    "bankCode": 40012,
    "accountType": 40,
    "description": "(dev) Order 345",
    "trackingKey": "0192191042",
    "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" }
  },
  "numRef": "34567",
  "transactionId": "01M3QR8H0RH0XBCKYYD242YXNV",
  "type": "codi.qr.payment_received"
}
```

---

<!-- Fuente: https://docs.pey.mx/docs/webhooks/codi/pn/ -->

### Pago de notificación push CoDi recibido — `codi.pn.payment_received`

Este webhook se dispara cuando se completa un pago de notificación push CoDi.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `amount` | number | El monto del pago en MXN (pesos mexicanos) |
| `apiKeyId` | string | El ID de la API key asociada a este webhook |
| `bankAccountId` | string | ULID de la cuenta bancaria que recibió el pago. Solo está presente cuando se envió `bankAccountId` al crear la notificación push |
| `concept` | string | El concepto que se muestra al pagador |
| `datePaid` | number | Marca de tiempo Unix en segundos de cuándo se completó el pago |
| `metadata` | object | Información adicional de la transacción. Ver Respuesta de metadata |
| `numRef` | string | El número de referencia asignado a Banxico |
| `transactionId` | string | El identificador único (ULID) de la transacción (el mismo que devuelve `POST /codi/pn`) |
| `type` | string | El tipo de evento (`codi.pn.payment_received`) |

```json
{
  "amount": 100,
  "apiKeyId": "01M3QMMR6X9CBVDY1SF3G8QWNW",
  "bankAccountId": "01JBAVWE4NS5TGXHWGMX3KH23Q",
  "concept": "(dev) Order 45",
  "datePaid": 1790724758,
  "metadata": {
    "clabe": "000000000000000000",
    "bankCode": 40012,
    "accountType": 40,
    "description": "(dev) Order 45",
    "trackingKey": "0192191042",
    "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" }
  },
  "numRef": "4567",
  "transactionId": "01M3QR5E7XHXMNZDEPFH3JAWS0",
  "type": "codi.pn.payment_received"
}
```

---

<!-- Fuente: https://docs.pey.mx/docs/webhooks/payment-link/status-update/ -->

### Actualización de estado del link de pago — `payment_link.status_updated`

Este webhook se dispara cuando cambia el estado de un link de pago.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `apiKeyId` | string | El ID de la API key asociada a este webhook |
| `type` | string | El tipo de evento (`payment_link.status_updated`) |
| `paymentLinkId` | string | El identificador único (ULID) del link de pago |
| `status` | string | Puede ser `PROCESSING`, `PARTIAL` o `PAID` |
| `clientReferenceId` | string | El ID de referencia del cliente proporcionado al crear el link de pago |
| `remainingAmount` | number | El monto restante por pagar en MXN. `0` cuando el estado es `PAID`. |
| `transactions` | array | Lista de Objetos de transacción que se liquidaron contra este link de pago |

```json
{
  "apiKeyId": "01HXYZ1234567890ABCDEFGH",
  "type": "payment_link.status_updated",
  "paymentLinkId": "01HXYZ1234567890ABCDEFGH",
  "status": "PAID",
  "clientReferenceId": "order-12345",
  "remainingAmount": 0,
  "transactions": [
    {
      "transactionId": "01HXYZTXN1234567890ABCDE",
      "paymentMethod": "CARD",
      "datePaid": 1715000000,
      "amount": 153.50,
      "amountBreakdown": { "base": 100.00, "tip": 50.00, "fee": 3.50 },
      "applicationFee": 11.00,
      "metadata": { "externalMetadata": { "orderId": "12345", "customerEmail": "customer@example.com" } }
    }
  ]
}
```

---

<!-- Fuente: https://docs.pey.mx/docs/webhooks/bank-account/updated/ -->

### Cuenta bancaria actualizada — `bank.account.updated`

Este webhook se dispara cuando una cuenta bancaria registrada a través de Register Bank Account pasa a `ACTIVE` y puede recibir pagos CoDi.

Solo se envía en la transición a `ACTIVE`. Los estados `PENDING`, `PROCESSING` y `ERROR` no disparan un webhook; consúltalos con Get Bank Account.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `type` | string | El tipo de evento (`bank.account.updated`) |
| `bankAccountId` | string | ULID de la cuenta bancaria. Úsalo como `bankAccountId` al crear un QR o una notificación push CoDi |
| `name` | string | Nombre legal completo del titular de la cuenta |
| `ownerType` | string | Tipo de propietario de la cuenta bancaria. `API_KEY` para cuentas registradas a través de la API |
| `ownerId` | string | Identificador del propietario. El ID de la API key cuando `ownerType` es `API_KEY` |
| `taxId` | string | RFC del titular de la cuenta. Solo está presente si se proporcionó al registrarla |
| `codiStatus` | string | Estado del registro CoDi. Siempre `ACTIVE` en este webhook |
| `clabe` | string | CLABE de 18 dígitos |
| `entity` | string | Tipo de entidad titular de la cuenta: `BUSINESS` o `PERSON` |

El payload no incluye `alias`, `errorMessage` ni `dateCreated`. Esos solo están disponibles a través de Get Bank Account.

```json
{
  "type": "bank.account.updated",
  "bankAccountId": "01JBAVWE4NS5TGXHWGMX3KH23Q",
  "name": "Empresa SA de CV",
  "ownerType": "API_KEY",
  "ownerId": "01M3QMMR6X9CBVDY1SF3G8QWNW",
  "taxId": "XAXX010101000",
  "codiStatus": "ACTIVE",
  "clabe": "012180001234567899",
  "entity": "BUSINESS"
}
```

---

## 5. Tipos compartidos

<!-- Fuente: https://docs.pey.mx/docs/types/transaction-object/ -->

### Objeto de transacción

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `transactionId` | string | El identificador único (ULID) de la transacción |
| `paymentMethod` | string | El método de pago utilizado (p. ej. `CARD`) |
| `datePaid` | number | Marca de tiempo Unix (segundos) de cuándo se pagó la transacción |
| `amount` | number | Monto total cobrado, incluyendo propina y comisión |
| `amountBreakdown` | object | Ver Desglose del monto |
| `applicationFee` | number \| null | La comisión de aplicación retenida por pey. Puede ser null. |
| `metadata` | object | Información adicional de la transacción. Los campos presentes dependen del método de pago y del flujo utilizado. Ver Respuesta de metadata |

> **Info:** Esta es la forma resumida de una transacción tal como aparece dentro de las respuestas y webhooks de links de pago. Para obtener el recurso completo de la transacción, incluyendo su estado, moneda y el recurso que pagó, usa Get Transaction.

<!-- Fuente: https://docs.pey.mx/docs/types/amount-breakdown/ -->

### Desglose del monto

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `base` | number | Monto base de la transacción |
| `tip` | number | Monto de propina incluido en la transacción |
| `fee` | number | Monto de comisión incluido en la transacción |

<!-- Fuente: https://docs.pey.mx/docs/types/metadata-response/ -->

### Respuesta de metadata

Información adicional de una transacción, devuelta en el campo `metadata` de las respuestas de transacciones. Los campos presentes dependen del método de pago y del flujo utilizado.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `clabe` | string | CLABE de la cuenta bancaria del pagador (18 dígitos). Específico de transacciones con método de pago `CODI` |
| `bankCode` | number | Clave que Banxico utiliza para identificar el banco del pagador (5 dígitos). Específico de `CODI` |
| `accountType` | number | Clave que Banxico utiliza para identificar el tipo de cuenta bancaria del pagador (2 dígitos). Específico de `CODI` |
| `description` | string | Descripción de la transacción. Específico de `CODI` |
| `trackingKey` | string | Clave que Banxico utiliza para rastrear la transacción internamente. Específico de `CODI` |
| `externalMetadata` | object | Pares clave/valor adjuntados al recurso cuando se creó (solo presente si se estableció). Todos los valores se devuelven como strings sin importar el tipo enviado, p. ej. `"12345"`, `"false"`, `"null"`. Específico de operaciones realizadas a través de la REST API pública |

<!-- Fuente: https://docs.pey.mx/docs/types/bank-account/ -->

### Cuenta bancaria

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Identificador de Pey (ULID) de la cuenta bancaria. Úsalo como `bankAccountId` al crear un QR o una notificación push CoDi |
| `alias` | string | Alias de la cuenta bancaria |
| `name` | string | Nombre legal completo del titular de la cuenta |
| `clabe` | string | CLABE de 18 dígitos |
| `entity` | string | Tipo de entidad titular de la cuenta: `BUSINESS` o `PERSON` |
| `taxId` | string | RFC del titular de la cuenta. Solo está presente si se proporcionó al registrarla |
| `codiStatus` | string | Estado del registro CoDi. Ver Estado CoDi |
| `errorMessage` | string | Motivo por el que falló el registro CoDi. Solo está presente cuando `codiStatus` es `ERROR` |
| `dateCreated` | number | Marca de tiempo Unix (segundos) de cuándo se registró la cuenta bancaria |

#### Estado CoDi

| Valor | Descripción |
| --- | --- |
| `PENDING` | Recibida, aún no se envía a Banxico |
| `PROCESSING` | Registro con Banxico en proceso |
| `ACTIVE` | Registrada. La cuenta puede recibir pagos CoDi |
| `ERROR` | El registro falló. Ver `errorMessage` |

Solo las cuentas `ACTIVE` pueden recibir pagos. El registro con Banxico tarda hasta 5 días hábiles. Cuando la cuenta pasa a `ACTIVE`, se envía el webhook Cuenta bancaria actualizada.

> **Info:** Este es el objeto que devuelve Get Bank Account. Register Bank Account devuelve solo `id` y `codiStatus`.

---

## 6. Changelog

<!-- Fuente: https://docs.pey.mx/docs/changelog/bank-accounts/ -->

### Cuentas bancarias

Ahora puedes registrar cuentas bancarias CoDi a través de la API y elegir qué cuenta recibe cada pago CoDi.

**Nuevos endpoints**

- Register Bank Account: registra una CLABE bajo tu API key. La cuenta inicia como `PENDING` y pasa a `ACTIVE` cuando Pey completa el registro con Banxico.
- Get Bank Account: consulta una cuenta bancaria registrada y su `codiStatus`. El objeto y los valores de su estado se describen en el nuevo tipo Cuenta bancaria.
- Un nuevo webhook Cuenta bancaria actualizada se envía cuando una cuenta bancaria registrada a través de la API pasa a `ACTIVE`.

**Cambios**

- Create QR y Create Push Notification aceptan un `bankAccountId` opcional. Si se envía, el pago se recibe en esa cuenta bancaria. Si se omite, se recibe en la cuenta de pago CoDi vinculada a tu API key.
- Los webhooks de Notificación push y QR incluyen el campo `bankAccountId` con la cuenta que recibió el pago cuando se envió en la solicitud.
- Get Bank Account Transactions ahora documenta el objeto `externalMetadata` y solo lista transacciones CoDi.

<!-- Fuente: https://docs.pey.mx/docs/changelog/introduction/ -->

### Introducción

¡Bienvenido a la documentación pública de pey! Esta sección contendrá el registro general de cambios conforme la API evolucione; hasta entonces, no habrá contenido aquí.

---

## 7. Catálogo de códigos de error (`error.type`)

| Código | HTTP | Dónde / significado |
| --- | --- | --- |
| `INVALID_REQUEST` | 400 | JSON inválido o falta `apiKeyId` en la auth |
| `REQUEST_PARSING_ERROR` | 400 | Body no parseable o no es objeto JSON |
| `INCOMPLETE_PARAMETERS` | 400 | Faltan campos requeridos o ID en el path |
| `INVALID_PARAMETER` / `INVALID_PARAMETERS` | 400 | Parámetro inválido (expiración < 360, teléfono no de 10 dígitos, `entity` inválido, campo inesperado, `nextToken` inválido) |
| `INVALID_AMOUNT` | 400 | Monto fuera de rango (QR ≥ 0; push y links > 0; push ≤ 1,000,000) |
| `INVALID_STATE` | 400 | "API key does not have CoDi enabled" (la key no tiene cuenta `codi`) |
| `PEY_CONSISTENCY_ERROR` | 400 | La API key no tiene cuenta bancaria/Stripe ligada o falta `apiKeyId` |
| `INVALID_CLABE` | 400 | CLABE con dígito verificador inválido o banco sin CoDi |
| `INVALID_URL` | 400 | `successUrl`/`backUrl` sin HTTPS |
| `INVALID_HAS_TIP` | 400 | `hasTip` no booleano |
| `INVALID_CLIENT_REFERENCE_ID` | 400 | `clientReferenceId` no string o > 255 |
| `AUTH_ERROR` | 400 | Error obteniendo la info de auth |
| `BAD_REQUEST` | 400 | Genérico en `/codi/pn` |
| `FORBIDDEN` | 403 | El link de pago no es de tu API key |
| `NOT_FOUND` | 404 | Link, transacción o QR no existe / no es tuyo |
| `BANK_ACCOUNT_NOT_FOUND` | 404 | Cuenta bancaria no existe / no es tuya |
| `PAYMENT_LINK_NOT_PENDING` | 409 | El link ya no está `PENDING` |
| `CONCURRENT_UPDATE` | 409 | Carrera al actualizar el link |
| `CALL_LIMIT_REACHED` | 429 | Límite de llamadas del periodo alcanzado |
| `INTERNAL_SERVER_ERROR` | 500 | Error interno |
| `SERVICE_UNAVAILABLE` / `FLAGS_UNAVAILABLE` | 503 | Endpoint en mantenimiento |
