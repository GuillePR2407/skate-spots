# Fase 2a: el catálogo se sirve desde una API

Estado: aprobado el 2026-12-16. Parte de [docs/plan.md](../../plan.md).

## Intención
Que los spots de Barcelona salgan de una base de datos a través de una API propia, sin cuentas.
Para quien usa la web no cambia nada; es la base de la fase 2b.

## Fuera de esta fase
Cuentas, escribir datos por la API, confirmaciones, fotos, app móvil y panel de administración.

## Enfoques
- **A. Un solo Worker sirve la web y `/api/*` (elegido).** Mismo dominio, un despliegue y sin CORS.
  La web no se mueve de carpeta, así que el despliegue actual sigue valiendo.
- B. Dos Workers (web y API). Más separado, pero con dos despliegues, CORS y versiones que pueden
  no coincidir. Se puede pasar a esto más adelante si hace falta.
- C. La web lee Supabase directamente. Menos código, pero el plan exige que todo pase por la API.

## Cómo encaja
    navegador -> Worker -> /api/*  -> Hono -> Hyperdrive -> PostgreSQL + PostGIS (Supabase)
                       \-> el resto -> archivos de la web (dist/)

- `server/`: API, consultas y migraciones SQL. Reutiliza `src/spots/types.ts` y `logic.ts`.
- La web pide el catálogo con un `SpotRepository` que lo une a los spots del navegador, como hasta ahora.

## API
| Ruta | Respuesta |
|---|---|
| `GET /api/spots` | `{ spots: Spot[] }` |
| `GET /api/spots?near=41.38,2.17&radius=2000` | Los que están a esa distancia en metros, del más cercano al más lejano |
| `GET /api/spots/:id` | `{ spot: Spot }`, o 404 |

- Los errores son `{ error: { code, message } }`: 400 si los parámetros no valen, 404 si no existe,
  503 si la base de datos no responde. Nunca se devuelve el error interno.
- `radius` está limitado a 50 km. Las respuestas correctas se guardan en caché 5 minutos.
- La web no usa `near` todavía: ordena en local, porque el centro cambia con cada arrastre. Servirá
  cuando el catálogo no quepa entero en una respuesta.

## Datos
Tabla `spots`: los campos de `Spot`, fechas, y una columna `location` (PostGIS) calculada a partir de
`lat` y `lng`, con índice. La base de datos rechaza tipos, estados y obstáculos desconocidos y
coordenadas imposibles. `curated.ts` sigue siendo el origen de los datos: un comando genera con él el
SQL que carga la tabla, y se puede repetir sin duplicar.

En Supabase se activa la seguridad por filas, para que su API pública no exponga la tabla. La única
regla permite leer al usuario propio del Worker, que no puede escribir.

## Si la base de datos falla
- La web usa el catálogo incluido en el código si la API falla, tarda más de 4 segundos o devuelve
  algo que no es válido. Nadie ve un mapa vacío.
- Supabase pausa los proyectos gratuitos con poca actividad en 7 días. Una tarea programada hace una
  consulta cada 6 horas para evitarlo. Si aun así se pausa, actúa el punto anterior.

## Pruebas
- API y consultas contra PostgreSQL + PostGIS reales dentro de Vitest (PGlite), con las mismas
  migraciones que producción.
- Repositorio web: API correcta, caída, lenta y con datos dañados.
- Comprobación final con `wrangler dev` y en la web publicada.

## Dependencias nuevas
| Paquete | Para qué | ¿Llega al usuario? |
|---|---|---|
| `hono` | API | No, solo servidor |
| `postgres` | Conexión a la base de datos | No, solo servidor |
| `wrangler` | Desarrollo y despliegue | No, solo desarrollo |
| `@electric-sql/pglite`, `@electric-sql/pglite-postgis` | Base de datos en los tests | No, solo desarrollo |

Las de desarrollo son grandes: en conjunto, las cinco ocupan unos 280 MB en `node_modules`.

## Entregas
1. Este diseño, la API, la base de datos y sus tests. No afecta a la web publicada hasta configurar Supabase.
2. La web pasa a leer de la API, con el catálogo incluido como respaldo.
