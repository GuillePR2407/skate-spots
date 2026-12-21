# Estado del proyecto

Última actualización: 2026-12-17. Para retomar, lee esto primero.

**En una frase:** el mapa está publicado y lee los 25 spots de una base de datos propia. Las cuentas
guardan spots privados, que se pueden proponer para el mapa público, pero están ocultas al público.
El administrador ya puede añadir fotos desde el teléfono. El mapa enseña dónde estás
y abre rutas por varios spots. **Siguiente: probarlo en la calle y, después, diseñar los clips.**

- Web: https://skate-spots.guillempr2003.workers.dev
- Todo lo hecho está fusionado en `main` y publicado (PR #3 a #22).

## Fases

| Fase (ver [plan.md](plan.md)) | Estado |
|---|---|
| 1. Publicar el mapa | Hecha |
| 2a. Catálogo desde una API | Hecha |
| 2b. Cuentas, parte 1: cuentas y spots privados | Hecha y probada con una cuenta real |
| 2b. Parte 2: proponer y aprobar spots | Hecha y publicada (PR #17). Falta probar el recorrido completo con una cuenta real |
| Rediseño: imagen del spot más cercano, Material 3 Expressive y versión móvil | Hecho (PR #15). Falta probarlo en un teléfono real y en Safari |
| 3. Fotos y clips | Fotos del administrador: hechas y publicadas (PR #18). Clips y fotos de otras personas: sin empezar |
| Ubicación en el mapa | Hecha y publicada (PR #21). Falta probarla en la calle |
| Rutas en Google Maps | Hechas y publicadas (PR #22). Falta probarlas en un teléfono |
| Vídeos de YouTube | Hechos y publicados (PR #24), con la barra de arriba (Map, Videos) y los filtros tras un botón |
| Después: app móvil, abrir las cuentas, perfiles, comentarios, eventos, feed | Sin empezar |

## Qué hace hoy

- Mapa de Barcelona en inglés, con modo claro y oscuro, en escritorio y móvil.
- Lista ordenada por distancia al centro del mapa, con búsqueda y filtros por tipo (cualquiera de los elegidos) y obstáculo (todos los elegidos).
- El spot más cercano al centro del mapa se ve en grande, con su imagen y su nombre, y cambia al mover el mapa.
- Cada spot enseña su primera foto. Si no tiene, `SpotImage` dibuja sus obstáculos sobre el color de su tipo.
- El administrador añade y quita fotos desde la ficha, con la cámara del teléfono o eligiendo un archivo.
- El diseño sigue Material 3 Expressive con colores propios y sin librerías: todo está en `src/styles.css`. Cada tipo de spot
  tiene su forma en `src/shapes.ts`.
- Arriba hay una barra con el nombre, las secciones (Map y Videos; Feed irá aquí) y el botón de ajustes, con el tema
  y la cuenta. Al cambiar de sección, el mapa sigue montado y conserva lo que se estaba haciendo.
- En móvil, la lista es un panel que se abre desde abajo y se cierra tocando el mapa.
- Los filtros se abren con el botón que hay junto al buscador, que dice cuántos hay marcados.
- "Locate me" enseña dónde estás con un punto azul, que se mueve contigo. La posición no se guarda ni se envía.
- "Plan route" abre en Google Maps una ruta por los spots elegidos, en el orden más corto en línea recta. Se abre andando.
- "Videos" enseña los últimos vídeos largos de Thrasher, The Berrics y Jenkem, del más nuevo al más antiguo, y
  cada uno se abre en YouTube. Es una sección de la barra de arriba, sin textos de explicación.
- Ficha de cada spot, con "Get directions" y un enlace para compartirlo.
- Sin cuenta, los spots que añade cada persona se guardan solo en su navegador.
- Si la API falla, tarda más de 4 segundos o devuelve datos no válidos, la web usa el catálogo que lleva incluido.
- En las versiones de prueba, y en la web publicada tras abrir `/?sign-in`: entrar con Google, declarar 16 años o más, salir y borrar la
  cuenta. Probado con una cuenta real, también el borrado en Supabase.
- Con cuenta, los spots nuevos se guardan en ella como privados y se pueden importar los del navegador.
- Desde la ficha de un spot privado se propone para el mapa público. La ficha avisa si hay otro spot a menos de
  100 m y muestra si está en revisión, aprobado o rechazado, con el motivo.
- El administrador revisa las propuestas desde "Account": puede corregirlas, aprobarlas o rechazarlas, y
  retirar del mapa un spot propuesto.

## Cómo está montado

    navegador -> Worker de Cloudflare -> archivos de la web (dist/)
                                      -> /api/spots -> Hyperdrive con caché -> catálogo
                                      -> /api/me, /api/admin -> Hyperdrive sin caché -> cuentas y propuestas
                                      -> /api/photos -> Supabase Storage
                                      -> /api/videos -> feeds públicos de YouTube (en memoria media hora)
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
- **Supabase:** migraciones 0001 a 0004 ejecutadas; fotos en la carpeta `spot-photos` de "Storage"; usuarios `api_reader` y `api_accounts` creados.
- **Google Cloud:** la app debe seguir en modo "Testing", para que solo entren las cuentas de "Test users".
- **Stadia Maps:** autorizada solo la dirección de la web publicada.

Las contraseñas y el "Client secret" de Google no están en el repositorio. La dirección de Supabase,
su clave `sb_publishable_` y los identificadores de Hyperdrive sí, porque no son secretos.

## Por hacer

### 1. Con la web publicada
- [x] Entrar como administrador en la web publicada con `/?sign-in`.
- [x] Subir una primera foto real (Mar Bella).
- [ ] Hacer las fotos de los demás spots.
- [ ] Añadir más spots usando como guía el mapa de La Skateosphere
      (https://laskateosphere.com/es/barcelona-skate-spots-map-laskateopshere/): elegir los que se conocen o se
      visitan y añadirlos con datos propios (ubicación comprobada, tipo, obstáculos y fotos).
- [ ] Probar con una cuenta real el recorrido de un spot nuevo: añadir, proponer, aprobar y ponerle fotos.
- [ ] Anotar lo que moleste al usarla en la calle.

- [ ] Ubicación: ver si el punto azul sigue a la persona al caminar.
- [ ] Rutas: contar cuántas paradas muestra Google en el teléfono con más de 4 spots, en su app y en el navegador. En el
      ordenador salen las 10. Si el teléfono también las enseña, quitar el aviso (`routeHint`, en `src/App.tsx`).

### 2. Próximas entregas, en orden
1. Clips enlazados de YouTube o Instagram, en cada spot. Se propuso empezar por los que añade el administrador, sin abrir las cuentas.
   Sin diseñar.
2. App móvil.
3. Decidir si se abren las cuentas. Después, perfiles, comentarios, eventos y feed ([plan.md](plan.md)).

Ideas sin orden decidido:
- Elegir la portada o cambiar el orden de las fotos. Hoy la portada es la más antigua.
- Que "Get directions" también se abra andando. Hoy el transporte lo elige Google.
- Que el administrador edite un spot público desde su ficha. Está previsto con los comentarios y se puede adelantar.
- Fotos de otras personas. Necesita reglas de moderación y abrir antes las cuentas.

### Sin prisa
- [ ] PR #1 y #2, de Dependabot: actualizan dos acciones de GitHub. Sin revisar.
- [ ] Borrar las ramas ya fusionadas, en local y en GitHub.

## Decisiones que conviene recordar

- **Las cuentas no se abren al público por ahora.** Es un proyecto de portfolio y no habrá página de
  privacidad con un contacto. Por eso el botón "Sign in" está oculto en la web publicada y lo seguirá
  estando después de la entrega 3. El administrador lo hace aparecer en su teléfono con `/?sign-in`. Qué hace falta para abrirlas: [accounts.md](accounts.md).
- **Solo Google para entrar.** El email necesitaría un dominio y un servicio de envío.
- **No se copian mapas de spots de otras webs.** La Skateosphere tiene unos 200 spots, pero es trabajo suyo y no
  dice que se pueda reutilizar. Se usa solo como guía; importarlo entero necesitaría su permiso.
- **Los vídeos van por fecha**, aunque Thrasher publique mucho más que The Berrics y Jenkem.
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
- **Fotos y spots aprobados:** pueden tardar unos minutos en verse, porque el catálogo se guarda en caché.
- **Migraciones nuevas:** hay que ejecutarlas en Supabase antes de fusionar el código que las usa.
- **Publicación:** Cloudflare puede tardar unos minutos en empezar después de fusionar.

## Cómo comprobar que todo está bien

    npm ci
    npm test            # 380 tests el 2026-12-17
    npm run lint
    npm run typecheck
    npm run build
