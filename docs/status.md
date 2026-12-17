# Estado del proyecto

Última actualización: 2026-12-16, al terminar la sesión. Para retomar, lee esto primero.

**En una frase:** el mapa está publicado y lee los 25 spots de una base de datos propia. Las cuentas
funcionan, pero están ocultas al público y todavía no guardan spots. **Lo siguiente es la entrega 3 de
la fase 2b: spots privados e importación.**

- Web: https://skate-spots.guillempr2003.workers.dev
- Todo lo hecho está fusionado en `main` y publicado (PR #3 a #11).

## Fases

| Fase (ver [plan.md](plan.md)) | Estado |
|---|---|
| 1. Publicar el mapa | Hecha, salvo que un skater local revise los 25 spots |
| 2a. Catálogo desde una API | Hecha |
| 2b. Cuentas, parte 1: cuentas y spots privados | Entregas 1 y 2 hechas. **Falta la 3** |
| 2b. Parte 2: proponer y aprobar spots | Sin diseñar |
| 2b. Parte 3: "confirmado por X personas" | Sin diseñar |
| 3 en adelante: fotos y clips, app móvil, perfiles, eventos, feed | Sin empezar |

## Qué hace hoy

- Mapa de Barcelona en inglés, con modo claro y oscuro, en escritorio y móvil.
- Lista ordenada por distancia al centro del mapa, con búsqueda y filtros por tipo y obstáculo.
- Ficha de cada spot, con "Get directions" y un enlace para compartirlo.
- Los spots que añade cada persona se guardan solo en su navegador.
- Si la API falla, tarda más de 4 segundos o devuelve datos no válidos, la web usa el catálogo que lleva incluido.
- En las versiones de prueba, además: entrar con Google, declarar 16 años o más, salir y borrar la
  cuenta. Probado con una cuenta real, también el borrado en Supabase.

## Cómo está montado

    navegador -> Worker de Cloudflare -> archivos de la web (dist/)
                                      -> /api/spots -> Hyperdrive con caché -> catálogo
                                      -> /api/me    -> Hyperdrive sin caché -> cuentas
    navegador -> Supabase -> Google   (solo para iniciar sesión)

| Dónde | Qué hay |
|---|---|
| `src/spots/` | Tipos, lógica y `SpotRepository`, por donde pasan todos los datos |
| `src/account/` | Sesión y cuenta. `config.ts` decide si el botón se ve |
| `src/components/` | Pantallas. Solo `SpotMap` conoce Leaflet |
| `server/` | API, consultas, migraciones y tests con PostgreSQL en memoria |
| `wrangler.jsonc` | Conexiones y configuración de Cloudflare |
| `public/_headers` | Servidores a los que puede conectarse la web |

Guías: [api.md](api.md) (catálogo y cómo editar spots) y [accounts.md](accounts.md) (cuentas).

## Servicios configurados

- **Cloudflare:** al fusionar en `main` se publica la web. Cada PR tiene su versión de prueba.
- **Supabase:** migraciones 0001 y 0002 ejecutadas; usuarios `api_reader` y `api_accounts` creados.
- **Google Cloud:** la app debe seguir en modo "Testing", para que solo entren las cuentas de "Test users".
- **Stadia Maps:** autorizada solo la dirección de la web publicada.

Las contraseñas y el "Client secret" de Google no están en el repositorio. La dirección de Supabase,
su clave `sb_publishable_` y los identificadores de Hyperdrive sí, porque no son secretos.

## Por hacer

### 1. Fase 2b, entrega 3 (diseño ya aprobado)
Diseño: [2026-12-16-accounts-design.md](superpowers/specs/2026-12-16-accounts-design.md). La API
(`/api/me/spots`) ya está hecha y probada; falta la parte de la web:

- [ ] Una implementación de `SpotRepository` que guarde en la cuenta. `src/account/service.ts` solo
      llama a `/api/me`: tiene que poder llamar también a `/api/me/spots`.
- [ ] Marcar esos spots como "Private" y los que siguen en el navegador como "Only in this browser".
- [ ] Al entrar, ofrecer la importación una vez, y después desde el menú de la cuenta. Cada spot se
      quita del navegador solo cuando el servidor confirma que lo ha guardado.
- [ ] Al salir, quitar de la pantalla los spots de la cuenta.
- [ ] Avisos: cuenta que no responde, límite de 500 spots y textos demasiado largos (`TEXT_LIMITS`).
- [ ] Cambiar el aviso del formulario, que hoy dice que los spots solo se guardan en el navegador.
- [ ] Probarlo con una cuenta real en la versión de prueba antes de fusionar.

Al importar se pierde la fecha de creación original: la API pone la del momento en que se guarda.

### 2. Después
- [ ] Diseñar la parte 2 (proponer y aprobar) y la parte 3 (confirmar). Las reglas están en `plan.md`.

### Pendiente del propietario
- [ ] En Supabase, desactivar "Email" en "Authentication" → "Sign In / Providers". Seguía activado al
      cerrar la sesión.
- [ ] Que un skater local revise los 25 spots ([spot-sources.md](spot-sources.md)).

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
    npm test            # 227 tests el 2026-12-16
    npm run lint
    npm run typecheck
    npm run build
