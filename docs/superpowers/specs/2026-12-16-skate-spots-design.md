# Skate Spots: diseño (v1)

Estado: aprobado el 2026-12-16

## Intención
Web con un mapa de spots famosos de skate, inspirada en skatemaps.app. Sirve para
probar el entorno de desarrollo y es la primera pieza de una futura red social
para skaters.

## Objetivos
- Ver en un mapa una lista fija de 20-30 spots icónicos de todo el mundo.
- Buscar por nombre o ciudad, y filtrar por tipo.
- Abrir la ficha de un spot desde el mapa o desde la lista.
- Añadir spots propios pulsando en el mapa, y poder editarlos y borrarlos.
- Funcionar bien en móvil y en escritorio.

## Fuera de la v1
Cuentas, servidor, spots compartidos, fotos, comentarios, sesiones, eventos,
mercado, rankings y app nativa.

## Qué sería un fracaso
- Tener que rehacer el mapa y las fichas al añadir un servidor.
- Coordenadas inventadas: cada spot fijo se contrasta con una fuente.
- Perder los spots del usuario sin avisar.

## Enfoques considerados
- **A. React + TypeScript + Vite + Leaflet/OpenStreetMap (elegido).** Sin cuentas
  ni claves. Los spots propios se quedan en el navegador hasta que haya servidor.
- B. Next.js + Supabase. Base social desde el principio, con más configuración
  antes de ver algo útil.
- C. Expo. Móvil y web, pero con código de mapa distinto y arranque más lento.

## Pantalla
Escritorio: panel lateral y mapa. Móvil: mapa a pantalla completa y panel
inferior desplegable.

    +----------------------+---------------------------------+
    | SKATE SPOTS          |                            [+]  |
    | [Buscar...        ]  |        o            o      [-]  |
    | Todos Plaza Street.. |              o                  |
    | 24 spots             |    +--------------------+       |
    |----------------------|    | MACBA              |  o    |
    | MACBA     Barcelona  |    | Barcelona · Plaza  |       |
    | Southbank Londres    |    | Descripción...     |       |
    | ...                  |    +--------------------+       |
    | [+ Añadir spot]      |                    [Ubicarme]   |
    +----------------------+---------------------------------+

## Comportamiento
- Búsqueda y filtro afectan a la vez a la lista, al mapa y al contador.
  La búsqueda ignora mayúsculas y tildes.
- Añadir: botón, pulsar en el mapa, rellenar formulario, guardar. Se puede cancelar.
- Los spots propios usan un marcador distinto. Solo esos se editan o borran;
  borrar pide confirmación.
- "Ubicarme" centra el mapa. Si se deniega el permiso, se muestra un aviso.
- Si el guardado falla o los datos guardados están dañados, se avisa, la lista
  fija sigue funcionando y los datos dañados no se sobrescriben.

## Datos
Spot: `id` (UUID en los propios, texto fijo en los famosos), `name`, `city`,
`country`, `lat`, `lng`, `type` (plaza, street, skatepark, bowl, diy),
`status` (activo, modificado, desaparecido), `description`,
`source` (curated, user), `createdAt` (solo en los propios).

Obligatorio al añadir: nombre, tipo y posición. El estado es "activo" por defecto.

## Arquitectura
- Datos: un `SpotRepository` asíncrono (listar, crear, actualizar, borrar). La v1
  une el archivo fijo con localStorage. Un servidor futuro implementaría la
  misma interfaz.
- Lógica: búsqueda, filtros y validación como funciones puras, sin React ni Leaflet.
- Interfaz: mapa, lista, ficha y formulario como componentes separados.

## Restricciones
- Atribución de OpenStreetMap visible. Su servidor público de mapas vale para uso
  ligero; antes de publicar con tráfico real habrá que cambiar de proveedor.
- Proyecto en una carpeta hermana de `dev-env`, partiendo de su `template/`.
  Repositorio propio y privado en GitHub (`skate-spots`).
- Scripts `lint`, `typecheck` y `test`, que es lo que ejecuta el CI de la plantilla.

## Pruebas
Vitest para lógica y repositorio; Testing Library para lista, ficha y formulario;
comprobación final en navegador, en tamaño móvil y escritorio.

## A criterio de quien lo construya
Selección exacta de spots, estilo visual (propuesta: oscuro, tipografía
contundente y un color de acento) y textos. Interfaz en español.
