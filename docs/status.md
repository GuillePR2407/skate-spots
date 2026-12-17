# Estado del proyecto

Última actualización: 2026-12-17. Para retomar, lee esto primero.

**En una frase:** el mapa está publicado y lee los 25 spots de una base de datos propia. Las cuentas
guardan spots privados, que se pueden proponer para el mapa público, pero están ocultas al público.
**Siguiente: ejecutar la migración 0004 y empezar a hacer fotos de los spots.**

- Web: https://skate-spots.guillempr2003.workers.dev
- Todo lo hecho está fusionado en `main` y publicado (PR #3 a #15).

## Fases

| Fase (ver [plan.md](plan.md)) | Estado |
|---|---|
| 1. Publicar el mapa | Hecha |
| 2a. Catálogo desde una API | Hecha |
| 2b. Cuentas, parte 1: cuentas y spots privados | Hecha y probada con una cuenta real |
| 2b. Parte 2: proponer y aprobar spots | Hecha. Falta probar las pantallas con una cuenta real |
| Rediseño: imagen del spot más cercano, Material 3 Expressive y versión móvil | Hecho (PR #15). Falta probarlo en un teléfono real y en Safari |
| 2b. Parte 3: "confirmado por X personas" | Sin diseñar |
| 3. Fotos y clips | Fotos del administrador: hechas, falta activarlas. Clips y fotos de otras personas: sin empezar |
| 4 en adelante: app móvil, perfiles, eventos, feed | Sin empezar |

## Qué hace hoy

- Mapa de Barcelona en inglés, con modo claro y oscuro, en escritorio y móvil.
- Lista ordenada por distancia al centro del mapa, con búsqueda y filtros por tipo (cualquiera de los elegidos) y obstáculo (todos los elegidos).
- El spot más cercano al centro del mapa se ve en grande, con su imagen y su nombre, y cambia al mover el mapa.
- Cada spot enseña su primera foto. Si no tiene, `SpotImage` dibuja sus obstáculos sobre el color de su tipo.
- El administrador añade y quita fotos desde la ficha, con la cámara del teléfono o eligiendo un archivo.
- El diseño sigue Material 3 Expressive con colores propios y sin librerías: todo está en `src/styles.css`. Cada tipo de spot
  tiene su forma en `src/shapes.ts`.
- En móvil, la lista es un panel que se abre desde abajo y se cierra tocando el mapa. El tema y la cuenta están
  en el menú que se abre desde el nombre de la aplicación.
- Ficha de cada spot, con "Get directions" y un enlace para compartirlo.
- Sin cuenta, los spots que añade cada persona se guardan solo en su navegador.
- Si la API falla, tarda más de 4 segundos o devuelve datos no válidos, la web usa el catálogo que lleva incluido.
- En las versiones de prueba, además: entrar con Google, declarar 16 años o más, salir y borrar la
  cuenta. Probado con una cuenta real, también el borrado en Supabase.
- Con cuenta, los spots nuevos se guardan en ella como privados y se pueden importar los del navegador.
- Desde la ficha de un spot privado se propone para el mapa público. La ficha avisa si hay otro spot a menos de
  100 m y muestra si está en revisión, aprobado o rechazado, con el motivo.
- El administrador revisa las propuestas desde "Account": puede corregirlas, aprobarlas o rechazarlas, y
  retirar del mapa un spot propuesto.

## Cómo está montado

    navegador -> Worker de Cloudflare -> archivos de la web (dist/)
                                      -> /api/spots -> Hyperdrive con caché -> catálogo
                                      -> /api/me    -> Hyperdrive sin caché -> cuentas
    navegador -> Supabase -> Google   (solo para iniciar sesión)

| Dónde | Qué hay |
|---|---|
| `src/spots/` | Tipos, lógica y `SpotRepository`, por donde pasan todos los datos |
| `src/account/` | Sesión, cuenta, spots privados e importación. `config.ts` decide si el botón se ve |
| `src/components/` | Pantallas. Solo `SpotMap` conoce Leaflet |
| `server/` | API, consultas, migraciones y tests con PostgreSQL en memoria |
| `wrangler.jsonc` | Conexiones y configuración de Cloudflare |
| `public/_headers` | Servidores a los que puede conectarse la web |

Guías: [api.md](api.md) (catálogo y cómo editar spots) y [accounts.md](accounts.md) (cuentas).

## Servicios configurados

- **Cloudflare:** al fusionar en `main` se publica la web. Cada PR tiene su versión de prueba.
- **Supabase:** migraciones 0001 a 0003 ejecutadas; usuarios `api_reader` y `api_accounts` creados.
- **Google Cloud:** la app debe seguir en modo "Testing", para que solo entren las cuentas de "Test users".
- **Stadia Maps:** autorizada solo la dirección de la web publicada.

Las contraseñas y el "Client secret" de Google no están en el repositorio. La dirección de Supabase,
su clave `sb_publishable_` y los identificadores de Hyperdrive sí, porque no son secretos.

## Por hacer

### 1. Fase 2b, parte 2: proponer y aprobar spots
Diseño: [2026-12-17-proposals-design.md](superpowers/specs/2026-12-17-proposals-design.md).

- [x] Entrega 1: migración, `seed.sql` y API.
- [x] En Supabase: ejecutar la migración 0003 y nombrar administrador ([accounts.md](accounts.md)).
- [x] Entregas 2 y 3: proponer desde la ficha, ver el estado y pantalla de revisión.
- [ ] Probarlas con una cuenta real en una versión de prueba.

### 2. Después
- [ ] Diseñar la parte 3 (confirmar). Las reglas están en `plan.md`.
- [ ] Fotos: ejecutar la migración 0004 ([accounts.md](accounts.md)) y probar con una foto real.
- [ ] Decidir cómo entra el administrador en la web publicada. El botón está oculto ahí y las versiones de
      prueba no tienen fondo de mapa.
- [ ] Probar la web en un teléfono real y en Safari.

### Sin prisa
- [ ] PR #1 y #2, de Dependabot: actualizan dos acciones de GitHub. Sin revisar.
- [ ] Borrar las ramas ya fusionadas, en local y en GitHub.

## Decisiones que conviene recordar

- **Las cuentas no se abren al público por ahora.** Es un proyecto de portfolio y no habrá página de
  privacidad con un contacto. Por eso el botón "Sign in" está oculto en la web publicada y lo seguirá
  estando después de la entrega 3. Qué hace falta para abrirlas: [accounts.md](accounts.md).
- **Solo Google para entrar.** El email necesitaría un dominio y un servicio de envío.
- **Los datos se editan en `src/spots/curated.ts`**, pero la web no cambia hasta ejecutar
  `server/seed.sql` en Supabase.
- **Las versiones de prueba usan la misma base de datos que la web.** Hay que separarlas antes de abrir
  las cuentas.

## Para no tropezar

- **Comandos:** si Vitest dice "failed to find the current suite", la terminal está en `c:\` en
  minúscula. Entra en `C:\Users\...` con mayúscula.
- **Versiones de prueba:** el mapa sale sin fondo (error 401), porque Stadia Maps no autoriza esas direcciones.
- **En local no se puede completar la entrada con Google:** `npm run dev` no tiene API, y con
  `npm run dev:api` no hay base de datos. Las cuentas se prueban en la versión de prueba de un PR.
- **`npm run dev:api` puede cerrarse solo** en Windows. Pasó varias veces y no se averiguó la causa; en
  Cloudflare no ocurre.
- **Publicación:** Cloudflare puede tardar unos minutos en empezar después de fusionar.

## Cómo comprobar que todo está bien

    npm ci
    npm test            # 358 tests el 2026-12-17
    npm run lint
    npm run typecheck
    npm run build
