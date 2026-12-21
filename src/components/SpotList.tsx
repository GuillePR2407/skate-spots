import { useId, useRef, useState } from 'react'
import { useSlidingRows } from '../motion'
import { shapeStyle } from '../shapes'
import { distanceBetween, formatDistance, storageLabel } from '../spots/logic'
import { NO_FILTERS, OBSTACLE_LABELS, TYPE_LABELS } from '../spots/types'
import type { Coordinates, Spot, SpotFilters } from '../spots/types'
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
  /** Paradas de la ruta que se está eligiendo, en orden. Sin esto, pulsar un spot abre su ficha. */
  route?: readonly string[] | null
}

/** Opciones que se pueden marcar a la vez. */
function FilterGroup<T extends string>({ label, options, chosen, onChange }: {
  label: string
  options: Record<T, string>
  chosen: T[]
  onChange(chosen: T[]): void
}) {
  const id = useId()
  return (
    <div className="filters" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      {(Object.entries(options) as [T, string][]).map(([value, name]) => {
        const pressed = chosen.includes(value)
        return (
          <button
            key={value}
            type="button"
            className="filter"
            aria-pressed={pressed}
            onClick={() => onChange(pressed ? chosen.filter((item) => item !== value) : [...chosen, value])}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}

export default function SpotList(props: Props) {
  const { spots, center, filters, selectedId, signedIn = false, onFiltersChange, onSelect, route } = props
  const rows = useRef<HTMLUListElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const chosen = filters.types.length + filters.obstacles.length
  const filtered = chosen > 0
  useSlidingRows(rows, spots.map(({ id }) => id).join())
  return (
    <div className="spot-list" ref={list}>
      <div className="search-row">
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
        <button
          ref={toggle}
          type="button"
          className="filters-button"
          aria-label={filtered ? `Filters (${chosen})` : 'Filters'}
          title="Filters"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          <Icon name="filter" />
          {filtered && <span className="count" aria-hidden="true">{chosen}</span>}
        </button>
      </div>
      <div id={panelId} hidden={!open}>
        <FilterGroup
          label="Type"
          options={TYPE_LABELS}
          chosen={filters.types}
          onChange={(types) => onFiltersChange({ ...filters, types })}
        />
        <FilterGroup
          label="Obstacles"
          options={OBSTACLE_LABELS}
          chosen={filters.obstacles}
          onChange={(obstacles) => onFiltersChange({ ...filters, obstacles })}
        />
      </div>
      <div className="summary">
        <p role="status">
          {`${spots.length} ${spots.length === 1 ? 'spot' : 'spots'} · distance from map center`}
        </p>
        {filtered && (
          <button
            type="button"
            className="clear"
            onClick={() => {
              onFiltersChange({ ...NO_FILTERS, query: filters.query })
              // Este botón desaparece: sin esto, quien usa el teclado perdería su sitio.
              toggle.current?.focus({ preventScroll: true })
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {spots.length === 0 ? (
        <p className="empty">No spots match your search</p>
      ) : (
        <ul className="rows" ref={rows}>
          {spots.map((spot) => {
            const storage = storageLabel(spot, signedIn)
            const stop = route ? route.indexOf(spot.id) + 1 : 0
            return (
              <li key={spot.id} data-id={spot.id}>
                <button
                  type="button"
                  className="row"
                  style={shapeStyle(spot.type)}
                  aria-current={spot.id === selectedId || undefined}
                  aria-pressed={route ? stop > 0 : undefined}
                  onClick={() => onSelect(spot.id)}
                >
                  <SpotImage spot={spot} square />
                  <span className="row-text">
                    <span className="row-name">{spot.name}</span>{' '}
                    <span className="row-kind">{storage ?? TYPE_LABELS[spot.type]}</span>
                  </span>{' '}
                  {stop > 0 && <span className="row-stop" aria-hidden="true">{stop}</span>}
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
