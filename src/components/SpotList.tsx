import { useRef } from 'react'
import { useSlidingRows } from '../motion'
import { shapeStyle } from '../shapes'
import { distanceBetween, formatDistance, storageLabel } from '../spots/logic'
import { OBSTACLE_LABELS, TYPE_LABELS } from '../spots/types'
import type { Coordinates, Spot, SpotFilters, SpotType } from '../spots/types'
import Icon from './Icon'
import SpotImage from './SpotImage'

interface Props {
  spots: Spot[]
  center: Coordinates
  filters: SpotFilters
  selectedId: string | null
  signedIn?: boolean
  onFiltersChange(filters: SpotFilters): void
  onSelect(id: string): void
}

const TYPES: [SpotFilters['type'], string][] = [
  ['all', 'All'],
  ...(Object.entries(TYPE_LABELS) as [SpotType, string][]),
]

export default function SpotList(props: Props) {
  const { spots, center, filters, selectedId, signedIn = false, onFiltersChange, onSelect } = props
  const rows = useRef<HTMLUListElement>(null)
  useSlidingRows(rows, spots.map(({ id }) => id).join())
  return (
    <div className="spot-list">
      <div className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Search spot or city"
          placeholder="Search spot or city"
          value={filters.query}
          onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
        />
      </div>
      <div className="filters" role="group" aria-label="Filter by type">
        {TYPES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="filter"
            aria-pressed={filters.type === value}
            onClick={() => onFiltersChange({ ...filters, type: value })}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="obstacle-filter">
        Obstacle
        <select
          value={filters.obstacle}
          onChange={(event) =>
            onFiltersChange({ ...filters, obstacle: event.target.value as SpotFilters['obstacle'] })
          }
        >
          <option value="all">Any</option>
          {Object.entries(OBSTACLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p className="count" role="status">
        {`${spots.length} ${spots.length === 1 ? 'spot' : 'spots'} · distance from map center`}
      </p>
      {spots.length === 0 ? (
        <p className="empty">No spots match your search</p>
      ) : (
        <ul className="rows" ref={rows}>
          {spots.map((spot) => {
            const storage = storageLabel(spot, signedIn)
            return (
              <li key={spot.id} data-id={spot.id}>
                <button
                  type="button"
                  className="row"
                  style={shapeStyle(spot.type)}
                  aria-current={spot.id === selectedId || undefined}
                  onClick={() => onSelect(spot.id)}
                >
                  <SpotImage spot={spot} square />
                  <span className="row-text">
                    <span className="row-name">{spot.name}</span>{' '}
                    <span className="row-kind">{storage ?? TYPE_LABELS[spot.type]}</span>
                  </span>{' '}
                  <span className="row-place">{formatDistance(distanceBetween(center, spot))}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
