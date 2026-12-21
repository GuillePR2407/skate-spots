# API del catálogo

El mismo Worker de Cloudflare sirve la web y la API. El diseño está en
[superpowers/specs/2026-12-16-catalogue-api-design.md](superpowers/specs/2026-12-16-catalogue-api-design.md).

| Ruta | Respuesta |
|---|---|
| `GET /api/spots` | Todo el catálogo |
| `GET /api/spots?near=41.38,2.17&radius=2000` | Los spots a esa distancia en metros (2.000 por defecto, 50.000 como máximo), del más cercano al más lejano |
| `GET /api/spots/:id` | Un spot, o 404 |
| `GET /api/videos` | Los últimos vídeos largos de los canales de `server/videos.ts`, del más nuevo al más antiguo. Se leen de YouTube como mucho cada media hora; 503 si no responde ningún canal |
| `GET /api/videos/:id/thumbnail.jpg` | La miniatura de un vídeo de esa lista, o 404. Pasa por el Worker para que la web no se conecte a YouTube hasta que se abre un vídeo |

Los errores tienen la forma `{ "error": { "code", "message" } }`.

## Configurar la base de datos (una sola vez)

**Las contraseñas no se guardan en el repositorio ni se comparten en chats.**

1. **Crear las tablas.** En Supabase, abre "SQL Editor" y ejecuta el contenido de
   `server/migrations/0001_spots.sql`. Después, el de `server/seed.sql`.
2. **Dar acceso a la API.** Genera una contraseña larga, solo con letras y números, y ejecuta:

       alter role api_reader with login password 'LA-CONTRASEÑA';

   Este usuario solo puede leer los spots. No uses el usuario `postgres` para la API.
3. **Conectar Cloudflare.** En Supabase, pulsa "Connect" y copia la "Direct connection". Cambia el
   usuario por `api_reader` y la contraseña por la del paso 2. En Cloudflare, entra en "Hyperdrive" →
   "Create Configuration" y pega el resultado:

       postgresql://api_reader:LA-CONTRASEÑA@db.TU-PROYECTO.supabase.co:5432/postgres

4. **Activarla.** Añade a `wrangler.jsonc` el identificador que da Cloudflare (no es secreto):

       "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "EL-IDENTIFICADOR" }]

   Ponlo también dentro de `"previews"`, para que funcione en las versiones de prueba de cada PR.

La web lee el catálogo de la API. Si la API falla, tarda más de 4 segundos o devuelve datos no válidos,
usa el que lleva incluido (`src/spots/curated.ts`) y deja un aviso en la consola del navegador.

## Cambiar spots

1. Edita `src/spots/curated.ts` y `docs/spot-sources.md`.
2. Ejecuta `npm run db:seed`, que actualiza `server/seed.sql`. Un test avisa si se olvida.
3. Ejecuta `server/seed.sql` en el "SQL Editor" de Supabase. Es lo que cambia la web publicada: hasta
   entonces, muestra los datos anteriores (con hasta 5 minutos de caché). Los spots propios quedan igual que
   en el archivo: borra los que ya no estén en él. Los propuestos por la gente (`origin = 'proposal'`) no se tocan.

No ejecutes una copia antigua de `seed.sql` después de la migración 0003: borraría los spots propuestos.

## Desarrollo

- `npm test` prueba la API y el SQL con PostgreSQL y PostGIS en memoria; no hace falta instalar nada.
- `npm run dev` abre solo la web, sin API: usa el catálogo incluido.
- `npm run dev:api` abre la web y la API juntas, como en Cloudflare. Sin base de datos local, la API
  responde 503.
