# Cuentas y spots privados

El diseño está en
[superpowers/specs/2026-12-16-accounts-design.md](superpowers/specs/2026-12-16-accounts-design.md).

Todas las rutas exigen la cabecera `Authorization: Bearer <sesión de Supabase>` y nunca se guardan en caché.

| Ruta | Qué hace |
|---|---|
| `GET /api/me` | `{ "account": { "id" } }`, o `null` si falta crearla |
| `POST /api/me` | Crea la cuenta. Exige `{ "over16": true }` |
| `DELETE /api/me` | Borra la cuenta, sus spots y el usuario de Supabase |
| `GET /api/me/spots` | Los spots propios |
| `PUT /api/me/spots/:id` | Crea o reemplaza un spot propio. El identificador es un UUID que elige el cliente |
| `DELETE /api/me/spots/:id` | Lo borra, o 404 |

Errores propios: `unauthenticated` (401), `account_required` (403) y `limit_reached` (409, 500 spots).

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

## En la web

- `src/account/` gestiona la sesión. La librería de Supabase solo se descarga al entrar o si ya hay sesión.
- `accountRepository.ts` suma los spots de la cuenta a los del navegador. Los nuevos van a la cuenta; al
  editar o borrar, cada spot se cambia donde está guardado.
- Al importar, un spot se quita del navegador solo cuando el servidor confirma que lo ha guardado. Si algo
  falla, el resto se queda en el navegador y se puede repetir.
- El botón "Sign in" aparece en local y en las versiones de prueba, pero no en la web publicada
  (`HIDDEN_ON`, en `config.ts`).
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
