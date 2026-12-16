import { TYPE_LABELS } from '../spots/types'
import type { Spot, SpotType, TypeFilter } from '../spots/types'

interface Props {
  spots: Spot[]
  query: string
  type: TypeFilter
  selectedId: string | null
  onQueryChange(query: string): void
  onTypeChange(type: TypeFilter): void
  onSelect(id: string): void
}

const FILTERS: [TypeFilter, string][] = [
  ['all', 'Todos'],
  ...(Object.entries(TYPE_LABELS) as [SpotType, string][]),
]

export default function SpotList(props: Props) {
  const { spots, query, type, selectedId, onQueryChange, onTypeChange, onSelect } = props
  return (
    <div className="spot-list">
      <input
        className="search"
        type="search"
        aria-label="Buscar spot o ciudad"
        placeholder="Buscar spot o ciudad"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      <div className="filters" role="group" aria-label="Filtrar por tipo">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="filter"
            aria-pressed={type === value}
            onClick={() => onTypeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="count" role="status">
        {spots.length === 1 ? '1 spot' : `${spots.length} spots`}
      </p>
      {spots.length === 0 ? (
        <p className="empty">No hay spots con esa búsqueda</p>
      ) : (
        <ul className="rows">
          {spots.map((spot) => (
            <li key={spot.id}>
              <button
                type="button"
                className="row"
                aria-current={spot.id === selectedId || undefined}
                onClick={() => onSelect(spot.id)}
              >
                <span className="row-name">{spot.name}</span>
                <span className="row-place">{spot.city || 'Sin ciudad'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
