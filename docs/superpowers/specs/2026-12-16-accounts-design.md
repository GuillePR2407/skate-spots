# Fase 2b, parte 1: cuentas y spots privados

Estado: aprobado el 2026-12-16. Parte de [docs/plan.md](../../plan.md).

## Intención
Que los spots que alguien añade no se pierdan al borrar los datos del navegador y se vean en todos
sus dispositivos. Es también la base para proponer spots (parte 2) y confirmarlos (parte 3).

## Objetivos
- Entrar con Google, salir y borrar la cuenta con todos sus datos.
- Guardar spots privados en la cuenta e importar los del navegador.
- Que nadie, por error, vea los spots de otra persona.

**No entra:** email, proponer, aprobar, confirmar, rol de administrador, fotos, perfiles y app móvil.

**Sería un fracaso** que el mapa pidiera una cuenta para verse, que cargara más lento para quien no la
tiene, o que alguien perdiera sus spots al importarlos.

## Enfoques
- **A. Solo Google; la web guarda la sesión y la API la comprueba (elegido).** Sin dominio ni servicio
  de correo. La app móvil podrá usar la misma API.
- B. Google y email. Entra todo el mundo, pero el correo de Supabase solo escribe al equipo del
  proyecto y envía 2 mensajes por hora: hacen falta un servicio de envío y un dominio. Se puede añadir después.
- C. La API gestiona la sesión con cookies. Protege mejor la sesión si alguien inyecta código en la
  web, pero exige más código propio y un sistema distinto para el móvil.

## Qué ve la persona

    ┌──────────────────────────────┐    ┌──────────────────────────────┐
    │ Skate Spots       ☾  Sign in │    │ One last step                │
    │ [buscar]                     │    │ [ ] I'm 16 or older          │
    │ MACBA              120 m     │ -> │ How we use your data         │
    │ Mi bordillo        Private   │    │ [Create account]   [Cancel]  │
    └──────────────────────────────┘    └──────────────────────────────┘

- **Sin cuenta** todo sigue igual: se ve el mapa y los spots propios se guardan en el navegador.
- **La primera vez**, después de Google, hay que declarar que se tienen 16 años o más. Con "Cancel" se
  borra lo que Google haya enviado.
- **Con cuenta**, "Sign in" pasa a ser un menú: importar (si queda algo), privacidad, salir y borrar la
  cuenta. Los spots nuevos van a la cuenta y se marcan como "Private".
- **Importar.** Si hay spots en el navegador, se pregunta una vez: "You have 3 spots saved in this
  browser. Add them to your account?". Cada uno se quita del navegador solo cuando el servidor
  confirma que lo ha guardado. Si alguien dice que no, siguen visibles como "Only in this browser" y
  se pueden importar desde el menú. Se pregunta porque el navegador puede ser compartido.
- **Al salir**, los spots de la cuenta desaparecen de ese dispositivo.
- **Si la cuenta no responde**, se ve el catálogo y un aviso. Si falla al guardar, el formulario
  conserva lo escrito, como ahora.
- **Borrar la cuenta** pide confirmación y no se puede deshacer.

## Cómo encaja

    navegador -> Google -> Supabase -> sesión en el navegador
    navegador -> /api/me/... con la sesión -> Worker la comprueba -> PostgreSQL

- La web usa `@supabase/auth-js` solo para iniciar y mantener la sesión. Se descarga al pulsar
  "Sign in" o si ya hay una sesión: quien solo mira el mapa no lo carga.
- El Worker comprueba la firma de la sesión con las claves públicas de Supabase, además de quién la
  emitió, para quién y si ha caducado. Hono ya lo incluye. No hace falta guardar ninguna clave secreta.
- La cuenta es otra implementación de `SpotRepository`; el mapa y la lista no saben de dónde sale cada spot.

## API
Todas las rutas exigen sesión y responden con `Cache-Control: no-store`.

| Ruta | Qué hace |
|---|---|
| `GET /api/me` | Dice si la cuenta está creada |
| `POST /api/me` | Crea la cuenta; exige `{ "over16": true }` |
| `DELETE /api/me` | Borra la cuenta, sus spots y el usuario de Supabase |
| `GET /api/me/spots` | Los spots propios |
| `PUT /api/me/spots/:id` | Crea o reemplaza un spot propio |
| `DELETE /api/me/spots/:id` | Lo borra |

- El navegador elige el identificador (UUID). Así, repetir una importación cortada no duplica spots.
- Errores nuevos: 401 sin sesión válida, 403 si falta crear la cuenta, 409 al superar 500 spots. Un
  spot de otra persona responde 404, igual que si no existiera.
- Máximo 100 caracteres en nombre, ciudad y país, y 2.000 en la descripción. Si un spot antiguo no
  cumple, se queda en el navegador y se avisa.

## Datos
- `accounts`: identificador del usuario de Supabase y fecha en que declaró su edad. No copia el nombre,
  la foto ni el email de Google, que se quedan en Supabase.
- `user_spots`: los spots privados, con las mismas reglas que el catálogo. Va en una tabla aparte para
  que ninguna consulta pública pueda devolver uno privado.
- Un usuario de base de datos nuevo, `api_accounts`, accede solo a esas dos tablas. `api_reader` sigue
  sin poder escribir ni ver datos de cuentas.
- Borrar la cuenta se hace con una función de la base de datos que solo puede ejecutar `api_accounts`.
  Evita guardar en Cloudflare la clave de administrador de Supabase.
- La tarea programada borra los usuarios que entraron con Google y no terminaron de crear la cuenta en 24 horas.
- **Segunda conexión de Hyperdrive, sin caché.** La actual guarda resultados un rato: con datos
  personales, un spot recién guardado podría no aparecer.

## Privacidad y edad
- En España la edad mínima vigente para consentir es 14 años. Hay una ley en trámite que la subiría a
  16, según prensa de septiembre de 2026. Nuestro límite de 16 cumple en ambos casos.
- Es una declaración, no una comprobación. Hay que revisar la ley antes de la fase 4 (seguir a otras personas).
- Una página `/privacy` en inglés explica quién es el responsable y cómo contactar, qué se guarda y
  para qué, quién lo procesa (Supabase, Cloudflare, Google y Stadia Maps), cuánto tiempo, los derechos
  de cada persona y cómo reclamar ante la AEPD.
- Solo se guarda en el navegador lo necesario para funcionar, sin analítica ni publicidad.
- Esto no sustituye la opinión de un abogado.

**Cambio del 2026-12-16:** mientras sea un proyecto de portfolio no habrá página de privacidad ni
contacto. Por eso las cuentas no se abren al público: el botón sigue oculto en la web publicada y solo
se usan en pruebas propias. Los pasos para abrirlas están en [docs/accounts.md](../../accounts.md).

## Seguridad
- Los tests comprueban en cada ruta que una cuenta no puede leer, cambiar ni borrar spots de otra.
- También prueban sesiones caducadas, manipuladas, de otro proyecto y sin firma.
- Una política de contenido (CSP) limita desde dónde se carga código, porque la sesión está en el navegador.
- Se desactiva la API pública de Supabase, que no usamos. La seguridad por filas sigue activa.

## Pruebas
- API y SQL contra PostgreSQL real en memoria, con una copia mínima de la tabla de usuarios de Supabase.
- Web: entrar, cancelar, importar (completo, a medias y repetido), salir, borrar y servidor caído.
- Entrada real con Google en una versión de prueba, antes de publicar. Aquí se comprueba también el
  borrado en Supabase, que la copia de los tests no puede garantizar.

Las versiones de prueba usarán la misma base de datos solo mientras no haya usuarios. Quitar ese
acceso es el último paso antes de publicar.

## Entregas
1. Base de datos y API, con sus tests.
2. Entrar, crear y borrar la cuenta, y página de privacidad. El botón "Sign in" sigue oculto en la web publicada.
3. Spots privados e importación. Al terminar, se muestra el botón.

**Dependencia nueva:** `@supabase/auth-js`, unos 3 MB en `node_modules`. Llega al navegador solo al entrar.

## Configuración manual (con guía paso a paso en la entrega 1)
1. Ejecutar la nueva migración en Supabase y dar contraseña a `api_accounts`.
2. Crear en Cloudflare la segunda conexión de Hyperdrive, con la caché desactivada.
3. Crear las credenciales de Google y pegarlas en Supabase.
4. Autorizar en Supabase la dirección de la web y las de prueba, y desactivar su API pública.

## A criterio de quien lo construya
Los límites de tamaño, el límite de 500 spots, las 24 horas y los textos exactos.
