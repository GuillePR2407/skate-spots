# Cuentas, spots privados y propuestas

Diseños: [cuentas y spots privados](superpowers/specs/2026-12-16-accounts-design.md) y
[proponer y aprobar](superpowers/specs/2026-12-17-proposals-design.md).

Todas las rutas exigen la cabecera `Authorization: Bearer <sesión de Supabase>` y nunca se guardan en caché.

| Ruta | Qué hace |
|---|---|
| `GET /api/me` | `{ "account": { "id", "admin" } }`, o `null` si falta crearla |
| `POST /api/me` | Crea la cuenta. Exige `{ "over16": true }` |
| `DELETE /api/me` | Borra la cuenta, sus spots y el usuario de Supabase |
| `GET /api/me/spots` | Los spots propios, con el estado de su propuesta (`proposal`) si la tienen |
| `PUT /api/me/spots/:id` | Crea o reemplaza un spot propio. El identificador es un UUID que elige el cliente |
| `DELETE /api/me/spots/:id` | Lo borra, o 404. Si estaba en revisión, también retira la propuesta |
| `POST /api/me/spots/:id/proposal` | Lo propone para el mapa público. Exige `{ "confirmed": true }` |
| `DELETE /api/me/spots/:id/proposal` | Retira la propuesta, si sigue en revisión |

Errores propios: `unauthenticated` (401), `account_required` (403), `incomplete` (400, faltan datos para
proponerlo), `limit_reached` (409, 500 spots o 10 propuestas en revisión), `locked` (409, está en revisión o
ya publicado) y `already_resolved` (409).

Estas son solo para administradores. A cualquier otra cuenta le responden 404:

| Ruta | Qué hace |
|---|---|
| `GET /api/admin/proposals` | Las propuestas en revisión, de la más antigua a la más nueva |
| `POST /api/admin/proposals/:id/approve` | Publica el spot con los datos recibidos y devuelve su `id` público |
| `POST /api/admin/proposals/:id/reject` | La rechaza: `{ "reason", "note" }`. La nota es opcional |
| `POST /api/admin/spots/:id/retire` | Retira del mapa un spot propuesto, también con `reason` |
| `POST /api/admin/spots/:id/photos` | Añade una foto a un spot público: formulario con `large` y `small`, en JPEG. Devuelve su `id` |
| `DELETE /api/admin/photos/:id` | La quita |

Los motivos están en `REJECTION_REASONS`, en `src/spots/types.ts`.

## Configurar las cuentas (una sola vez)

**Las contraseñas y el "Client secret" de Google no se guardan en el repositorio ni se comparten en chats.**
Hasta terminar los pasos 1 a 3, estas rutas responden 503 y la web sigue funcionando igual.

1. **Crear las tablas.** En Supabase, abre "SQL Editor" y ejecuta
   `server/migrations/0002_accounts.sql`. Después genera una contraseña larga, solo con letras y
   números, distinta de la de `api_reader`, y ejecuta:

       alter role api_accounts with login password 'LA-CONTRASEÑA';

   Comprueba que esto devuelve `true`. Es el permiso que permite borrar una cuenta:

       select has_table_privilege('postgres', 'auth.users', 'delete');

2. **Segunda conexión, sin caché.** En Cloudflare, crea otra configuración de Hyperdrive igual que la
   primera, con el usuario `api_accounts` y su contraseña:

       postgresql://api_accounts:LA-CONTRASEÑA@db.TU-PROYECTO.supabase.co:5432/postgres

   Desactiva su caché ("Caching"). Con caché, un spot recién guardado podría tardar en aparecer.
   La primera configuración se queda como está: el catálogo sí usa caché.
3. **Activarlas.** Añade a `wrangler.jsonc` el identificador de la nueva conexión, con el nombre
   `HYPERDRIVE_ACCOUNTS`, y la dirección del proyecto de Supabase. Ninguno de los dos es secreto:

       "vars": { "SUPABASE_URL": "https://TU-PROYECTO.supabase.co" }

   Abre `https://TU-PROYECTO.supabase.co/auth/v1/.well-known/jwks.json`. Si `keys` está vacío, el
   proyecto usa el sistema antiguo: cámbialo en Supabase, en "JWT Signing Keys".
4. **Google.** En Google Cloud, crea un proyecto y entra en "Google Auth Platform". Configura la
   pantalla de consentimiento para usuarios externos y crea un cliente de tipo "Web application":
   - "Authorized JavaScript origins": la dirección de la web.
   - "Authorized redirect URIs": `https://TU-PROYECTO.supabase.co/auth/v1/callback`.

   Copia el "Client ID" y el "Client secret" en Supabase, en "Authentication" → "Sign In / Providers"
   → "Google". Desactiva ahí el acceso por email, que no usamos.
5. **Direcciones permitidas.** En Supabase, en "Authentication" → "URL Configuration", pon la
   dirección de la web como "Site URL".
6. **Cerrar lo que no se usa.** Desactiva la "Data API" de Supabase en su configuración: todo pasa por
   la nuestra.

7. **Clave pública.** Copia la "Publishable key" de Supabase (empieza por `sb_publishable_`) en
   `src/account/config.ts`. No es secreta: solo identifica la aplicación. La que empieza por
   `sb_secret_` sí lo es y no se usa.

## Activar las propuestas (una sola vez)

1. **Crear la tabla.** En Supabase, abre "SQL Editor" y ejecuta `server/migrations/0003_proposals.sql`. Hay que
   hacerlo antes de publicar el código que la usa: sin ella, las cuentas responden 503. La versión anterior
   del código funciona igual con la migración ya hecha.
2. **Nombrar administrador.** Con la cuenta ya creada en la web, ejecuta esto con su email. Debe devolver una fila:

       update private.accounts set is_admin = true
       where id = (select id from auth.users where email = 'EMAIL-DE-LA-CUENTA')
       returning id, is_admin;

   Para quitar el permiso, lo mismo con `false`. Al borrar la cuenta y crearla de nuevo, hay que repetirlo.

Las versiones de prueba usan la misma base de datos: un spot aprobado desde una de ellas aparece en la web
publicada hasta que se retire.

## Activar las fotos (una sola vez)

En Supabase, abre "SQL Editor" y ejecuta `server/migrations/0004_photos.sql`. Crea la tabla y la carpeta
`spot-photos` de "Storage" con sus permisos. Hay que hacerlo antes de publicar el código: sin la tabla, el catálogo
responde 503 y la web usa el que lleva incluido. La versión anterior funciona igual con la migración hecha.

Cómo funcionan:

- Solo las sube el administrador, y solo a spots públicos. Hasta 6 por spot; la más antigua es la portada.
- El navegador las reduce antes de enviarlas (`src/shrinkPhoto.ts`): una de 1600 px y otra cuadrada de 400 px. Al
  hacerlo se pierden los datos de la cámara, también el lugar.
- La API las guarda en Supabase Storage con la sesión del administrador, sin ninguna clave nueva. Supabase
  comprueba el permiso por su cuenta.
- Se ven en `/api/photos/:id/large.jpg` y `small.jpg`. Quien mira el mapa no se conecta a Supabase.
- Al retirar un spot del mapa, sus fotos dejan de salir, pero los archivos se quedan en "Storage". Se pueden
  borrar ahí a mano.

## En la web

- `src/account/` gestiona la sesión. La librería de Supabase solo se descarga al entrar o si ya hay sesión.
- `accountRepository.ts` suma los spots de la cuenta a los del navegador. Los nuevos van a la cuenta; al
  editar o borrar, cada spot se cambia donde está guardado.
- Al importar, un spot se quita del navegador solo cuando el servidor confirma que lo ha guardado. Si algo
  falla, el resto se queda en el navegador y se puede repetir.
- Al proponer un spot, su copia privada no se puede editar hasta que se resuelva. Cuando el spot público llega al
  catálogo, la web deja de mostrar la copia privada para que no salga dos veces.
- `useReview.ts` lleva las propuestas pendientes. Las correcciones del administrador se envían al aprobar y no
  se pierden si falla la red.
- El catálogo tarda unos 5 minutos en reflejar un spot aprobado o retirado.
- El botón "Sign in" aparece en local y en las versiones de prueba, pero no en la web publicada
  (`HIDDEN_ON`, en `config.ts`).
- El administrador entra en la web publicada abriendo una vez `/?sign-in`: el botón aparece solo en ese navegador,
  hasta que se borren sus datos. No es una protección: quien descubra la dirección verá el botón, pero Google
  solo deja entrar a las cuentas de "Test users".
- `public/_headers` limita a qué servidores se conecta la web. Si se añade uno nuevo, hay que incluirlo.

## Antes de abrir las cuentas al público

Mientras sea un proyecto de portfolio, las cuentas son solo para pruebas propias: en Google, la app se
queda en modo "Testing", que solo deja entrar a las cuentas añadidas en "Test users". Para abrirlas:

1. Completar `docs/privacy-draft/` con un nombre y un email de contacto, pasarlo a `public/` y enlazarlo
   desde `AccountPanel`. Al guardar datos de otras personas hay que informarles de quién los trata.
2. Quitar `HYPERDRIVE_ACCOUNTS` de `previews`, en `wrangler.jsonc`.
3. Publicar la app en Google y quitar `HIDDEN_ON`.

## Tarea programada

Cada 6 horas se borran los usuarios que entraron con Google y no crearon la cuenta en 24 horas.
Afecta a cualquier usuario de "Authentication" sin cuenta, también a los que se creen a mano.
