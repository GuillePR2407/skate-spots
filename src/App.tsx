import { useState } from 'react'
import SpotCard from './components/SpotCard'
import SpotForm from './components/SpotForm'
import SpotList from './components/SpotList'
import SpotMap from './components/SpotMap'
import { filterSpots } from './spots/logic'
import { browserStorage, createLocalRepository } from './spots/repository'
import type { SpotRepository } from './spots/repository'
import type { SpotDraft, TypeFilter } from './spots/types'
import { useSpots } from './spots/useSpots'

type Mode =
  | { kind: 'browse' }
  | { kind: 'picking' }
  | { kind: 'form'; initial: SpotDraft; position: { lat: number; lng: number }; editingId?: string }

const BROWSE: Mode = { kind: 'browse' }
const localRepository = createLocalRepository(browserStorage)

const emptyDraft = (lat: number, lng: number): SpotDraft => ({
  name: '', city: '', country: '', lat, lng, type: 'street', status: 'activo', description: '',
})

export default function App({ repository = localRepository }: { repository?: SpotRepository }) {
  const { spots, warning, loading, create, update, remove } = useSpots(repository)
  const [query, setQuery] = useState('')
  const [type, setType] = useState<TypeFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>(BROWSE)
  const [listOpen, setListOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)

  const visible = filterSpots(spots, query, type)
  const selected = visible.find((spot) => spot.id === selectedId)
  const message = notice ?? (warning !== dismissed ? warning : undefined)

  function applyFilters(nextQuery: string, nextType: TypeFilter) {
    setQuery(nextQuery)
    setType(nextType)
    if (!filterSpots(spots, nextQuery, nextType).some((spot) => spot.id === selectedId)) setSelectedId(null)
  }

  function select(id: string) {
    setSelectedId(id)
    setListOpen(false)
  }

  async function save(draft: SpotDraft, editingId?: string) {
    const spot = editingId ? await update(editingId, draft) : await create(draft)
    setQuery('')
    setType('all')
    select(spot.id)
    setMode(BROWSE)
  }

  async function removeSelected(id: string) {
    try {
      await remove(id)
      setSelectedId(null)
    } catch {
      setNotice('No se pudo borrar el spot. Puede que el navegador bloquee el almacenamiento.')
    }
  }

  return (
    <div className="app">
      <main className="stage">
        <SpotMap
          spots={visible}
          selectedId={selected?.id ?? null}
          picking={mode.kind !== 'browse'}
          draft={mode.kind === 'form' ? mode.position : null}
          onSelect={select}
          onPick={(lat, lng) =>
            setMode((current) =>
              current.kind === 'form'
                ? { ...current, position: { lat, lng } }
                : { kind: 'form', initial: emptyDraft(lat, lng), position: { lat, lng } },
            )
          }
          onLocateError={() =>
            setNotice('No se pudo obtener tu ubicación. Revisa el permiso de ubicación del navegador.')
          }
        />
        {message && (
          <div className="notice" role="alert">
            <p>{message}</p>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => (notice ? setNotice(null) : setDismissed(warning ?? null))}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )}
        {mode.kind === 'picking' && (
          <div className="hint">
            <p role="status">Pulsa en el mapa donde está el spot</p>
            <button type="button" onClick={() => setMode(BROWSE)}>
              Cancelar
            </button>
          </div>
        )}
        {mode.kind === 'browse' && selected && (
          <SpotCard
            key={selected.id}
            spot={selected}
            onClose={() => setSelectedId(null)}
            onEdit={() => {
              const { id, source: _source, createdAt: _createdAt, ...initial } = selected
              setMode({ kind: 'form', initial, position: { lat: initial.lat, lng: initial.lng }, editingId: id })
            }}
            onDelete={() => void removeSelected(selected.id)}
          />
        )}
      </main>
      <aside className={listOpen || mode.kind === 'form' ? 'panel open' : 'panel'}>
        <header>
          <h1>Skate Spots</h1>
          {mode.kind === 'browse' && (
            <button
              type="button"
              className="toggle"
              aria-expanded={listOpen}
              onClick={() => setListOpen(!listOpen)}
            >
              {listOpen ? 'Ver mapa' : 'Ver lista'}
            </button>
          )}
        </header>
        {mode.kind === 'form' ? (
          <SpotForm
            key={mode.editingId ?? 'new'}
            initial={mode.initial}
            position={mode.position}
            title={mode.editingId ? 'Editar spot' : 'Añadir spot'}
            onSubmit={(draft) => save(draft, mode.editingId)}
            onCancel={() => setMode(BROWSE)}
          />
        ) : (
          <>
            {loading ? (
              <p className="empty">Cargando spots…</p>
            ) : (
              <SpotList
                spots={visible}
                query={query}
                type={type}
                selectedId={selected?.id ?? null}
                onQueryChange={(next) => applyFilters(next, type)}
                onTypeChange={(next) => applyFilters(query, next)}
                onSelect={select}
              />
            )}
            {mode.kind === 'browse' && (
              <button
                type="button"
                className="primary add"
                onClick={() => {
                  setListOpen(false)
                  setSelectedId(null)
                  setMode({ kind: 'picking' })
                }}
              >
                Añadir spot
              </button>
            )}
          </>
        )}
      </aside>
    </div>
  )
}
