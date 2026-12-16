# Skate Spots Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web con un mapa de spots famosos de skate, donde el usuario también añade los suyos.

**Architecture:** React de una sola pantalla. La lógica (búsqueda, validación) son funciones puras; los datos pasan por un `SpotRepository` asíncrono que hoy usa localStorage y mañana un servidor. Solo `SpotMap` conoce Leaflet.

**Tech Stack:** Vite, React, TypeScript estricto, Leaflet + react-leaflet, Vitest, Testing Library, ESLint, CSS propio.

**Spec:** `docs/superpowers/specs/2026-12-16-skate-spots-design.md`

## Global Constraints

- Interfaz en español; código e identificadores en inglés.
- Tipos: `plaza | street | skatepark | bowl | diy`. Estados: `activo | modificado | desaparecido`.
- 20-30 spots fijos, cada uno con una fuente para sus coordenadas.
- Atribución de OpenStreetMap siempre visible.
- Sin servidor, cuentas, fotos ni claves de API.
- Scripts: `dev`, `build`, `lint`, `typecheck`, `test` (`vitest run`, sin modo watch).
- Trabajo en la rama `feat/map-v1`; nunca push directo a `main`. Conventional Commits.

## Review Focus

1. Pulsar en el mapa tras dar la vuelta al mundo (lng 370): se guarda 10. → Tarea 2
2. Dos pestañas abiertas: añadir en una no borra lo añadido en la otra. → Tarea 3
3. Guardado fallido (almacenamiento lleno): el formulario sigue abierto con lo escrito. → Tarea 5
4. El spot seleccionado deja de cumplir el filtro: su ficha se cierra. → Tarea 6
5. Nombre con solo espacios: se rechaza. → Tarea 2

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `src/spots/types.ts` | Tipos y etiquetas en español |
| `src/spots/logic.ts` | Filtrar y validar |
| `src/spots/curated.ts` | Spots fijos |
| `src/spots/repository.ts` | Interfaz y versión localStorage |
| `src/spots/useSpots.ts` | Estado de React sobre el repositorio |
| `src/components/{SpotMap,SpotList,SpotCard,SpotForm}.tsx` | Interfaz |
| `src/App.tsx`, `src/styles.css` | Composición y estilo |

Cada test va junto a su archivo (`logic.test.ts`, etc.).

---

### Task 1: Base del proyecto

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/test-setup.ts`, `README.md`. Modify `CLAUDE.md`. Test `src/App.test.tsx`.

**Interfaces:** Produces los scripts de Global Constraints y `App` (export default).

- [ ] **Step 1:** Crear rama `feat/map-v1`, generar la plantilla `react-ts` de Vite en el scratchpad y copiarla sin pisar `.gitignore`, `CLAUDE.md` ni `docs/`. Quitar la demo.
- [ ] **Step 2:** Instalar `leaflet react-leaflet` y, de desarrollo, `@types/leaflet vitest jsdom @testing-library/{react,user-event,jest-dom}`. Configurar Vitest con `jsdom` y `src/test-setup.ts`.
- [ ] **Step 3:** Test que falla: `render(<App />)` → `getByRole('heading', { name: 'Skate Spots' })`.
- [ ] **Step 4:** `App` mínimo con ese `h1`; `lang="es"` en `index.html`.
- [ ] **Step 5:** Rellenar los `TODO` de comandos y stack en `CLAUDE.md`; README con cómo arrancar.
- [ ] **Step 6:** `npm run lint && npm run typecheck && npm test && npm run build` → todo en verde. Commit `chore: set up vite react app`.

### Task 2: Tipos y lógica

**Files:** Create `src/spots/types.ts`, `src/spots/logic.ts`. Test `src/spots/logic.test.ts`.

**Interfaces:** Produces:
```ts
type SpotType = 'plaza' | 'street' | 'skatepark' | 'bowl' | 'diy'
type SpotStatus = 'activo' | 'modificado' | 'desaparecido'
interface SpotDraft { name: string; city: string; country: string; lat: number; lng: number;
  type: SpotType; status: SpotStatus; description: string }
interface Spot extends SpotDraft { id: string; source: 'curated' | 'user'; createdAt?: string }
const TYPE_LABELS: Record<SpotType, string>      // Plaza, Street, Skatepark, Bowl, DIY
const STATUS_LABELS: Record<SpotStatus, string>  // Activo, Modificado, Desaparecido
filterSpots(spots: Spot[], query: string, type: SpotType | 'all'): Spot[]
type DraftErrors = Partial<Record<keyof SpotDraft, string>>
validateDraft(draft: SpotDraft): { ok: true; draft: SpotDraft } | { ok: false; errors: DraftErrors }
isSpot(value: unknown): value is Spot
```

- [ ] **Step 1:** Tests que fallan:
  - `filterSpots`: `'malaga'` encuentra ciudad `'Málaga'`; `'MACBA'` y `' macba '` encuentran `'MACBA'`; tipo y texto se combinan; texto vacío con `'all'` devuelve todo.
  - `validateDraft`: nombre `'   '` → `errors.name === 'Ponle un nombre al spot'`; `lng: 370` → `draft.lng === 10`; `lat: 91` o `NaN` → `errors.lat`; los textos salen recortados; ciudad y país vacíos son válidos.
  - `isSpot`: rechaza `null`, tipo desconocido y `lat` como texto.
- [ ] **Step 2:** Ejecutar `npx vitest run src/spots/logic.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Tildes con `normalize('NFD')`; `lng` normalizada a [-180, 180).
- [ ] **Step 4:** Mismo comando → PASS. Commit `feat: add spot model and filtering`.

### Task 3: Spots fijos y repositorio

**Files:** Create `src/spots/curated.ts`, `src/spots/repository.ts`, `docs/spot-sources.md`. Test `src/spots/curated.test.ts`, `src/spots/repository.test.ts`.

**Interfaces:** Consumes Task 2. Produces:
```ts
const CURATED_SPOTS: readonly Spot[]
interface SpotRepository {
  list(): Promise<{ spots: Spot[]; warning?: string }>
  create(draft: SpotDraft): Promise<Spot>
  update(id: string, draft: SpotDraft): Promise<Spot>
  remove(id: string): Promise<void>
}
createLocalRepository(storage: Storage, curated?: readonly Spot[]): SpotRepository
const STORAGE_KEY = 'skate-spots:user:v1'
const BACKUP_KEY = 'skate-spots:user:v1:backup'
```

- [ ] **Step 1:** Elegir los spots y contrastar coordenadas y estado en la web. Anotar la URL de cada uno en `docs/spot-sources.md`. Si no se puede verificar, no entra.
- [ ] **Step 2:** Tests que fallan:
  - `curated`: entre 20 y 30, ids únicos, todos pasan `isSpot` y son `curated`; cada id aparece en `docs/spot-sources.md`.
  - `repository`: `create` devuelve UUID, `source: 'user'` y `createdAt`, y otro repositorio sobre el mismo storage lo lista; `update` y `remove` funcionan; con el id de un spot fijo lanzan error.
  - Dos repositorios sobre el mismo storage crean uno cada uno → `list()` devuelve ambos.
  - Storage con `'{roto'` → `list()` devuelve los fijos y un `warning`, y el contenido sigue intacto; tras `create`, `BACKUP_KEY` contiene `'{roto'`.
  - Array con un elemento inválido → se listan los válidos, con `warning`; la copia se guarda antes de escribir.
  - `getItem` que lanza → `list()` devuelve los fijos con `warning`. `setItem` que lanza → `create` rechaza.
- [ ] **Step 3:** Ejecutar `npx vitest run src/spots` → FAIL.
- [ ] **Step 4:** Implementar. Leer el storage antes de cada escritura, sin caché. Si la copia falla, no escribir. Si `BACKUP_KEY` ya existe, añadir un sufijo con la fecha.
- [ ] **Step 5:** Mismo comando → PASS. Commit `feat: add curated spots and local repository`.

### Task 4: Lista y ficha

**Files:** Create `src/components/SpotList.tsx`, `src/components/SpotCard.tsx` y sus tests.

**Interfaces:** Consumes Task 2. Produces:
```ts
SpotList(props: { spots: Spot[]; query: string; type: SpotType | 'all'; selectedId: string | null;
  onQueryChange(q: string): void; onTypeChange(t: SpotType | 'all'): void; onSelect(id: string): void })
SpotCard(props: { spot: Spot; onClose(): void; onEdit(): void; onDelete(): void })
```
`SpotList` recibe los spots ya filtrados.

- [ ] **Step 1:** Tests que fallan:
  - Lista: contador `'2 spots'` y `'1 spot'`; vacía muestra `'No hay spots con esa búsqueda'`; pulsar un spot llama a `onSelect(id)`; el filtro activo tiene `aria-pressed="true"`.
  - Ficha: muestra nombre, lugar, tipo, estado y descripción; un spot fijo no tiene Editar ni Borrar; uno propio sí; Borrar pide confirmación en la propia ficha (`'¿Borrar este spot?'`) y solo entonces llama a `onDelete`.
- [ ] **Step 2:** `npx vitest run src/components` → FAIL. Implementar → PASS.
- [ ] **Step 3:** Commit `feat: add spot list and card`.

### Task 5: Formulario

**Files:** Create `src/components/SpotForm.tsx` y su test.

**Interfaces:** Consumes Task 2. Produces:
```ts
SpotForm(props: { initial: SpotDraft; title: string; onSubmit(draft: SpotDraft): Promise<void>; onCancel(): void })
```

- [ ] **Step 1:** Tests que fallan: sin nombre muestra `'Ponle un nombre al spot'` y no llama a `onSubmit`; con datos válidos envía el borrador; si `onSubmit` rechaza, muestra `'No se pudo guardar el spot'` en un `role="alert"` y conserva lo escrito; mientras guarda, el botón está desactivado; Cancelar llama a `onCancel`.
- [ ] **Step 2:** `npx vitest run src/components/SpotForm.test.tsx` → FAIL. Implementar → PASS.
- [ ] **Step 3:** Commit `feat: add spot form`.

### Task 6: Mapa, composición y estilo

**Files:** Create `src/components/SpotMap.tsx`, `src/spots/useSpots.ts`, `src/styles.css`. Modify `src/App.tsx`, `src/main.tsx`, `src/App.test.tsx`.

**Interfaces:** Consumes Tasks 2-5. Produces:
```ts
SpotMap(props: { spots: Spot[]; selectedId: string | null; picking: boolean;
  onSelect(id: string): void; onPick(lat: number, lng: number): void; onLocateError(): void })
useSpots(repo: SpotRepository): { spots: Spot[]; warning?: string; loading: boolean;
  create(d: SpotDraft): Promise<Spot>; update(id: string, d: SpotDraft): Promise<Spot>; remove(id: string): Promise<void> }
App(props: { repository?: SpotRepository })  // por defecto, localStorage
```

- [ ] **Step 1:** Tests de `App` que fallan, con `SpotMap` sustituido por un doble que lista los spots y llama a `onPick(41.38, 2.16)`:
  - Buscar `'macba'` reduce a la vez lista, mapa y contador.
  - Seleccionar un spot abre su ficha; si el filtro lo excluye, la ficha se cierra.
  - Añadir spot → elegir punto → nombre → Guardar: aparece en la lista, seleccionado, y los filtros se reinician para que se vea. Cancelar al elegir punto vuelve al estado normal.
  - Editar y borrar un spot propio se reflejan en la lista.
  - Un `warning` del repositorio y `onLocateError` (`'No se pudo obtener tu ubicación'`) se muestran como avisos.
- [ ] **Step 2:** `npx vitest run src/App.test.tsx` → FAIL. Implementar `useSpots`, `SpotMap` y `App` → PASS. Marcadores con `L.divIcon`, distintos para los propios; la ficha es React, no un popup con HTML.
- [ ] **Step 3:** Cargar `frontend-design:frontend-design` y escribir `styles.css`: oscuro, tipografía contundente, un acento. Panel lateral desde 768px; por debajo, panel inferior desplegable. Foco visible y `prefers-reduced-motion`.
- [ ] **Step 4:** Los cuatro comandos de la Tarea 1 en verde. Commit `feat: add map and compose app`.

### Task 7: Comprobación final y PR

- [ ] **Step 1:** `npm run dev` y, en un navegador real a 1280x800 y 390x844: buscar, filtrar, abrir ficha, añadir, recargar (el spot sigue), editar, borrar y denegar la ubicación. Sin errores en consola y con la atribución visible.
- [ ] **Step 2:** Corregir lo que aparezca, con un test que lo reproduzca.
- [ ] **Step 3:** Push de `feat/map-v1`, abrir PR hacia `main` con la plantilla y comprobar que el CI pasa. No fusionar: lo decide el usuario.
