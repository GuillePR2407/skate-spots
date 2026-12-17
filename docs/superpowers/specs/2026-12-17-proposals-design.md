# Fase 2b, parte 2: proponer y aprobar spots

Estado: pendiente de aprobar. Parte de [docs/plan.md](../../plan.md) y de la
[parte 1](2026-12-16-accounts-design.md).

## Intención
Que el mapa crezca con lo que sabe la gente sin perder lo que lo diferencia: información fiable. Por eso
nada llega al mapa público sin que el administrador lo revise.

## Objetivos
- Proponer para el mapa público un spot privado propio, y saber en qué ha quedado.
- Revisar las propuestas desde la web: corregir, aprobar o rechazar con un motivo.
- Retirar del mapa un spot propuesto.

**No entra:** corregir spots que ya están en el mapa, confirmarlos (parte 3), fotos, avisos por email,
mostrar quién propuso cada spot y más de un nivel de administrador.

**Sería un fracaso** que se publicara algo sin revisar, que alguien perdiera su spot al proponerlo o que
actualizar el catálogo borrara los spots de la gente.

## Enfoques
- **A. Una tabla de propuestas que apunta al spot privado, y una pantalla de revisión (elegido).** Lo
  privado y lo público siguen separados. Al aprobar se copia al catálogo lo que el administrador ha visto.
- B. Marcar el spot como público en la propia tabla de spots privados. Menos código, pero un error en una
  consulta publicaría spots privados, y su dueño podría cambiarlos después de la revisión.
- C. Sin pantalla: revisar con SQL en Supabase. Es lo más rápido de construir, pero incómodo, sin mapa y
  fácil de equivocarse.

## Qué ve quien propone

    ┌───────────────────────────────┐    ┌───────────────────────────────┐
    │ Mi bordillo                   │    │ Suggest for the public map    │
    │ Private · Street · Active     │    │ ! 40 m from "MACBA". Same one?│
    │ [Get directions]              │ -> │ [ ] It's a public place and   │
    │ [Edit] [Delete]               │    │     I've skated or seen it    │
    │ [Suggest for the public map]  │    │ [Send for review]   [Cancel]  │
    └───────────────────────────────┘    └───────────────────────────────┘

| Estado | Etiqueta | Qué puede hacer |
|---|---|---|
| Privado | "Private" | Proponerlo |
| En revisión | "In review" | Retirar la propuesta. Para editarlo, antes hay que retirarla |
| Rechazado | "Not accepted", con el motivo | Editarlo y volver a proponerlo |
| Aprobado | Ninguna: es un spot más del mapa | Nada más. Lo mantiene el administrador |

- Solo se proponen spots de la cuenta. Los del navegador hay que importarlos antes.
- Hacen falta nombre, ciudad y descripción. No se admiten spots con estado "Gone".
- Solo a menos de 30 km del centro de Barcelona, por la regla de ir ciudad a ciudad. Fuera de ahí se
  explica y el spot sigue siendo privado.
- Si hay un spot público a menos de 100 m, se avisa, pero se puede enviar.
- En los DIY, la declaración añade que quien los cuida está de acuerdo.
- Máximo 10 propuestas en revisión por cuenta.
- El formulario avisa de que, si se aprueba, el spot sigue en el mapa aunque se borre la cuenta, sin
  ningún dato de quién lo propuso.

## Qué ve el administrador

    ┌───────────────────────────────┐
    │ Review (2)                    │
    │ Mi bordillo                   │   El mapa muestra la propuesta y los
    │ Street · Barcelona · 17 Dec   │   spots públicos de alrededor.
    │ Nearby: MACBA, 40 m           │
    │ [Edit] [Approve] [Reject v]   │
    └───────────────────────────────┘

- El botón "Account" lleva el número de propuestas pendientes. No hay avisos por email.
- **Aprobar** publica lo que se ve en pantalla, con las correcciones hechas.
- **Rechazar** exige un motivo: "Already on the map", "Private property", "Safety risk", "Not enough
  detail", "Needs the DIY crew's OK" u "Other". Se puede añadir una nota, que leerá quien lo propuso.
- **Retirar** quita del mapa un spot propuesto, también con motivo. Vuelve a ser privado para su dueño.
  Los 25 iniciales se siguen cambiando en `curated.ts`.
- No se muestra quién propone: no hace falta para decidir.

## Datos (migración 0003)
- `private.accounts` gana `is_admin`, falso por defecto. Solo se puede cambiar desde el editor SQL de
  Supabase: el usuario de la API no tiene permiso para modificar esa tabla.
- `private.proposals`: identificador, spot privado al que apunta, estado, motivo, nota, identificador
  público y fechas. Una por spot. Si se borra el spot o la cuenta, se borra la propuesta.
- `public.spots` gana `origin` (`curated` o `proposal`). **`seed.sql` pasará a tocar solo los `curated`:
  hoy borra cualquier spot que no esté en el código.**
- Aprobar y retirar son funciones de la base de datos que comprueban que quien las pide es administrador.
  Así `api_accounts` sigue sin poder escribir directamente en el catálogo.
- Cada decisión se aplica una sola vez. Si la propuesta ya se ha resuelto o retirado, se responde 409.

## API
Todas las rutas exigen sesión y no se guardan en caché.

| Ruta | Qué hace |
|---|---|
| `GET /api/me` | Añade si la cuenta es de administrador |
| `GET /api/me/spots` | Añade a cada spot el estado de su propuesta |
| `POST /api/me/spots/:id/proposal` | La envía |
| `DELETE /api/me/spots/:id/proposal` | La retira |
| `GET /api/admin/proposals` | Las pendientes, de la más antigua a la más nueva |
| `POST /api/admin/proposals/:id/approve` | Publica el spot con los datos recibidos |
| `POST /api/admin/proposals/:id/reject` | La rechaza, con motivo |
| `POST /api/admin/spots/:id/retire` | Retira del mapa un spot propuesto, con motivo |

- Las rutas de administrador responden 404 a cualquier otra cuenta.
- Editar un spot en revisión responde 409. Lo comprueba el servidor, no solo la pantalla.
- El servidor repite todas las comprobaciones: datos obligatorios, distancia, declaración y límite.
- El spot público recibe un identificador nuevo, para que nadie pueda elegir uno que ya exista.

## Casos que hay que cuidar
- **Al aprobar**, el catálogo tarda unos minutos en actualizarse por la caché. Hasta que aparezca, su
  dueño sigue viendo el privado. Nunca se ven los dos ni desaparecen ambos.
- **Si la API falla**, la web usa el catálogo incluido en el código, que no tiene los spots propuestos.
- **Pruebas:** las versiones de prueba usan la misma base de datos que la web. Un spot aprobado desde una
  versión de prueba aparece en la web publicada hasta que se retire.

## Pruebas
- API y SQL con PostgreSQL en memoria: que una cuenta normal no pueda revisar, que nadie proponga un spot
  ajeno, que dos decisiones a la vez no publiquen dos spots y que `seed.sql` respete los propuestos.
- Web: proponer, retirar, rechazar y reenviar, aprobar con correcciones y retirar del mapa.
- Recorrido completo con una cuenta real en una versión de prueba. El spot de prueba se retira al acabar.

## Entregas
1. Migración, `seed.sql` y API, con sus tests.
2. Proponer desde la ficha y ver el estado.
3. Pantalla de revisión y retirada.

"Sign in" sigue oculto en la web publicada, así que de momento solo lo usarán las cuentas de prueba.
No hay dependencias nuevas.

## Configuración manual (con guía en la entrega 1)
1. Ejecutar la migración 0003 en Supabase.
2. Marcar tu cuenta como administrador con una orden SQL.

## A criterio de quien lo construya
Los 30 km, los 100 m, las 10 propuestas y los textos exactos.
