# Skate Spots: plan del producto

Confirmado el 2026-12-16. Cambiado el 2026-12-17: los comentarios sustituyen a "confirmado por", y se añaden la
ubicación y las rutas. El 2026-12-21 se añaden los vídeos de YouTube, antes de los clips.

**Qué es:** un mapa de spots de skate, para web y móvil, que crecerá hasta ser una red social.
Es un proyecto de portfolio y aprendizaje full-stack, hecho por una sola persona, con menos de
20 € al mes y sin fecha límite. Puede convertirse en producto más adelante.

**Para quién:** primero, el skater que visita Barcelona.
**Qué lo diferencia:** información actual y fiable, no tener más spots que nadie.

## Fases

| Fase | Qué incluye |
|---|---|
| 1. Publicar el mapa | Fusionar las ramas, pasar a Stadia Maps, avisar de que los spots propios solo se guardan en el navegador, revisión de los spots por un skater local y publicar la web |
| 2a. API | El catálogo se sirve desde el servidor, sin cuentas |
| 2b. Cuentas | Proponer y aprobar spots, guardar privados e importar los del navegador (como privados) |
| 3. Fotos y clips | Fotos alojadas y reducidas antes de subirlas; vídeos enlazados de YouTube o Instagram |
| Ubicación | Ver en el mapa dónde estás |
| Rutas | Elegir varios spots y abrir en Google Maps una ruta que pasa por todos |
| Vídeos | Los últimos vídeos largos de Thrasher, The Berrics y Jenkem, del más nuevo al más antiguo y sin filtrar. Se abren en YouTube y no se guardan en la base de datos. El feed de la fase 6 sigue siendo el de lo que publique la gente |
| App móvil | Después de las rutas y los clips, con los textos ya sacados del código para poder traducirlos |
| Abrir las cuentas | Página de privacidad con un contacto y separar los datos de prueba. Se decide al llegar |
| 4. Perfiles y seguir | Nombre de usuario. Perfil privado por defecto; cada persona aprueba a sus seguidores |
| Comentarios | Comentarios en cada spot público. Además, el administrador edita los spots públicos desde su ficha |
| 5. Eventos | Spot, fecha y hora, texto y "voy"; solo para seguidores, y desaparecen al terminar |
| 6. Feed | Solo si hay suficiente gente publicando |

## Tecnología

- API propia en TypeScript con Hono, sobre PostgreSQL y PostGIS.
- Supabase solo para cuentas, base de datos y archivos. La web y el móvil pasan siempre por la API.
- App con Expo, en el mismo repositorio. Comparte tipos, lógica y cliente de la API; las pantallas
  y el mapa son propios.
- Login con Google o enlace por email, sin contraseñas.
- Mapa: Stadia Maps, plan gratuito. Solo vale para uso no comercial.

## Reglas

- **Acceso:** el mapa se ve sin cuenta. Para aportar hace falta una, con 16 años o más.
  Los spots privados solo los ve su dueño. No hay mensajes privados.
- **Ubicación:** solo se pide al pulsar "Locate me". No se guarda ni se envía a nuestro servidor.
- **Rutas:** las puede usar cualquiera, sin cuenta, con hasta 10 spots, también los privados propios. La web los ordena
  para acortar el recorrido en línea recta desde la ubicación o, si no la hay, desde el primero elegido. Se abre
  andando, y el transporte se puede cambiar en Google Maps. En el navegador del móvil, Google solo garantiza 4 spots: a partir del
  quinto se avisa.
- **Comentarios:** solo texto, hasta 500 caracteres, sin respuestas, del más nuevo al más antiguo y con su fecha. Se
  leen sin cuenta. Firma un nombre de usuario elegido, nunca el nombre ni el email de Google. El autor borra
  los suyos y el administrador, cualquiera. Al borrar la cuenta se borran.
- **Información actual:** la gente cuenta los cambios en los comentarios, y solo el administrador cambia el estado
  de un spot.
- **Moderación:** los spots se aprueban antes de publicarse. Las fotos, los clips y los comentarios salen
  al momento; tres denuncias de cuentas distintas los ocultan hasta revisarlos.
- **Retirar spots:** siempre si es propiedad privada, si hay un riesgo claro o si lo pide el dueño
  del lugar. Si es porque "se va a quemar", decide el administrador. Los DIY necesitan el visto
  bueno de quien los cuida (Picnic DIY ya es público en guías).
- **Crecimiento:** el catálogo propio crece ciudad a ciudad, y solo con alguien local que revise. La gente
  puede proponer spots de cualquier lugar (cambio del 2026-12-17). Los skateparks se pueden
  importar de OpenStreetMap respetando su licencia. No se copian datos ni fotos de FindSkateSpots.
- **Idioma:** inglés ahora; español y catalán cuando haya locales aportando.

## Éxito

Se mide por fases publicadas y por la opinión de 5 skaters reales. Se replantea como producto si
20 desconocidos aportan o comentan spots en un mes. Hasta entonces, sin anuncios, pagos ni más ciudades.

## Por comprobar

- Supabase gratis se pausa tras una semana sin uso, según fuentes secundarias. Resolver en la fase 2a.
- Requisitos legales de edad, datos y fotos, antes de la 2b.
- Costes y requisitos de Apple y Google, antes de la app.
