import L from 'leaflet'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import { START_CENTER } from '../spots/curated'
import type { Coordinates, Spot } from '../spots/types'
import type { Theme } from '../theme'
import 'leaflet/dist/leaflet.css'

export interface SpotMapProps {
  theme: Theme
  spots: Spot[]
  selectedId: string | null
  /** Con el modo de elegir activo, pulsar en el mapa llama a onPick. */
  picking: boolean
  /** Punto provisional del spot que se está añadiendo o editando. */
  draft: { lat: number; lng: number } | null
  onSelect(id: string): void
  onPick(lat: number, lng: number): void
  /** Ficha que flota sobre el mapa y que en móvil tapa la parte de abajo. */
  overlay: RefObject<HTMLElement | null>
  /** Centro de la parte visible del mapa. Avisa al terminar cada movimiento, no durante el arrastre. */
  onCenterChange(center: Coordinates): void
  onLocateError(): void
}

const START_ZOOM = 13

/** En local no pide clave. En producción hay que autorizar el dominio en la cuenta de Stadia Maps. */
const TILES: Record<Theme, string> = {
  light: 'https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png',
  dark: 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
}
const ATTRIBUTION = [
  ['https://stadiamaps.com/attribution/', 'Stadia Maps'],
  ['https://openmaptiles.org/', 'OpenMapTiles'],
  ['https://www.openstreetmap.org/copyright', 'OpenStreetMap'],
]
  .map(([href, name]) => `&copy; <a href="${href}">${name}</a>`)
  .join(' ')
const SPOT_ZOOM = 15

function Pin({ spot, selected, onSelect }: { spot: Spot; selected: boolean; onSelect(id: string): void }) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: ['pin', `pin-${spot.source}`, `pin-${spot.status}`, selected && 'pin-selected']
          .filter(Boolean)
          .join(' '),
        html: '<span></span>',
        iconSize: [32, 32],
      }),
    [spot.source, spot.status, selected],
  )
  // Leaflet deja los marcadores en el orden de tabulación, pero no los activa con el teclado.
  const marker = useRef<L.Marker>(null)
  useEffect(() => {
    const element = marker.current?.getElement()
    if (!element) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      onSelect(spot.id)
    }
    element.addEventListener('keydown', onKey)
    return () => element.removeEventListener('keydown', onKey)
  }, [icon, spot.id, onSelect])

  return (
    <Marker
      ref={marker}
      position={[spot.lat, spot.lng]}
      icon={icon}
      title={spot.name}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{ click: () => onSelect(spot.id) }}
    />
  )
}

const DRAFT_ICON = L.divIcon({ className: 'pin pin-draft', html: '<span></span>', iconSize: [32, 32] })

function DraftPin({ at, onMove }: { at: { lat: number; lng: number }; onMove(lat: number, lng: number): void }) {
  return (
    <Marker
      position={[at.lat, at.lng]}
      icon={DRAFT_ICON}
      title="Spot position"
      draggable
      keyboard={false}
      zIndexOffset={2000}
      eventHandlers={{
        dragend: (event) => {
          const { lat, lng } = (event.target as L.Marker).getLatLng()
          onMove(lat, lng)
        },
      }}
    />
  )
}

/** Píxeles tapados por abajo. En escritorio la ficha ocupa una esquina y no cuenta. */
function coveredBottom(map: L.Map, overlay: HTMLElement | null): number {
  if (!overlay) return 0
  const area = map.getContainer().getBoundingClientRect()
  const card = overlay.getBoundingClientRect()
  if (card.width < area.width * 0.7) return 0
  return Math.min(area.height, Math.max(0, area.bottom - card.top))
}

function Behavior({ selected, overlay, picking, onPick, onCenterChange, onLocateError }: {
  selected: Spot | undefined
  overlay: RefObject<HTMLElement | null>
  picking: boolean
  onPick(lat: number, lng: number): void
  onCenterChange(center: Coordinates): void
  onLocateError(): void
}) {
  const map = useMap()
  // Lo que hay que mantener en el centro visible cuando el mapa cambia de tamaño.
  const focus = useRef<Coordinates>(START_CENTER)

  const reportCenter = useCallback(() => {
    const { x, y } = map.getSize()
    const { lat, lng } = map.containerPointToLatLng([x / 2, (y - coveredBottom(map, overlay.current)) / 2])
    focus.current = { lat, lng }
    onCenterChange({ lat, lng })
  }, [map, overlay, onCenterChange])

  const showAt = useCallback(
    (target: Coordinates, zoom: number, animate: boolean) => {
      const shift = coveredBottom(map, overlay.current) / 2
      const center = map.unproject(map.project(target, zoom).add([0, shift]), zoom)
      map.setView(center, zoom, { animate })
    },
    [map, overlay],
  )

  useMapEvents({
    click: ({ latlng }) => {
      if (picking) onPick(latlng.lat, latlng.lng)
    },
    moveend: reportCenter,
    locationerror: onLocateError,
  })

  const id = selected?.id
  const lat = selected?.lat
  const lng = selected?.lng
  useEffect(() => {
    if (id === undefined || lat === undefined || lng === undefined) {
      // Al cerrarse la ficha cambia la parte visible aunque el mapa no se mueva.
      reportCenter()
      return
    }
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // En móvil el panel acaba de cerrarse: sin esto, Leaflet centraría con el tamaño viejo.
    map.invalidateSize({ pan: false })
    showAt({ lat, lng }, Math.max(map.getZoom(), SPOT_ZOOM), animate)
  }, [map, id, lat, lng, reportCenter, showAt])

  // El panel cambia de tamaño en móvil y Leaflet no lo detecta solo.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = map.getContainer()
      if (map.getSize().equals([clientWidth, clientHeight])) return
      const target = focus.current
      map.invalidateSize({ pan: false })
      showAt(target, map.getZoom(), false)
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, showAt])

  return (
    <button
      type="button"
      className="locate"
      // Leaflet escucha en el contenedor: sin esto, el botón contaría como pulsar en el mapa.
      ref={(button) => {
        if (button) L.DomEvent.disableClickPropagation(button)
      }}
      onClick={() => map.locate({ setView: true, maxZoom: 14 })}
    >
      Locate me
    </button>
  )
}

export default function SpotMap(props: SpotMapProps) {
  const { theme, spots, selectedId, overlay, picking, draft, onSelect, onPick, onCenterChange, onLocateError } = props
  return (
    <div className={picking ? 'map picking' : 'map'}>
      <MapContainer center={START_CENTER} zoom={START_ZOOM} minZoom={1} zoomSnap={0.25} worldCopyJump zoomControl={false}>
        <TileLayer url={TILES[theme]} maxZoom={20} attribution={ATTRIBUTION} />
        <ZoomControl position="topright" zoomInTitle="Zoom in" zoomOutTitle="Zoom out" />
        {spots.map((spot) => (
          <Pin key={spot.id} spot={spot} selected={spot.id === selectedId} onSelect={onSelect} />
        ))}
        {draft && <DraftPin at={draft} onMove={onPick} />}
        <Behavior
          selected={spots.find((spot) => spot.id === selectedId)}
          overlay={overlay}
          picking={picking}
          onPick={onPick}
          onCenterChange={onCenterChange}
          onLocateError={onLocateError}
        />
      </MapContainer>
    </div>
  )
}
