import L from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import { START_CENTER } from '../spots/curated'
import type { Coordinates, Spot } from '../spots/types'
import 'leaflet/dist/leaflet.css'

export interface SpotMapProps {
  spots: Spot[]
  selectedId: string | null
  /** Con el modo de elegir activo, pulsar en el mapa llama a onPick. */
  picking: boolean
  /** Punto provisional del spot que se está añadiendo o editando. */
  draft: { lat: number; lng: number } | null
  onSelect(id: string): void
  onPick(lat: number, lng: number): void
  /** Avisa al terminar cada movimiento, no durante el arrastre. */
  onCenterChange(center: Coordinates): void
  onLocateError(): void
}

const START_ZOOM = 13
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

function Behavior({ selected, picking, onPick, onCenterChange, onLocateError }: {
  selected: Spot | undefined
  picking: boolean
  onPick(lat: number, lng: number): void
  onCenterChange(center: Coordinates): void
  onLocateError(): void
}) {
  const map = useMap()
  useMapEvents({
    click: ({ latlng }) => {
      if (picking) onPick(latlng.lat, latlng.lng)
    },
    moveend: () => {
      const { lat, lng } = map.getCenter()
      onCenterChange({ lat, lng })
    },
    locationerror: onLocateError,
  })

  const id = selected?.id
  const lat = selected?.lat
  const lng = selected?.lng
  useEffect(() => {
    if (id === undefined || lat === undefined || lng === undefined) return
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // En móvil el panel acaba de cerrarse: sin esto, Leaflet centraría con el tamaño viejo.
    map.invalidateSize({ pan: false })
    map.setView([lat, lng], Math.max(map.getZoom(), SPOT_ZOOM), { animate })
  }, [map, id, lat, lng])

  // El panel cambia de tamaño en móvil y Leaflet no lo detecta solo.
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])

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
  const { spots, selectedId, picking, draft, onSelect, onPick, onCenterChange, onLocateError } = props
  return (
    <div className={picking ? 'map picking' : 'map'}>
      <MapContainer center={START_CENTER} zoom={START_ZOOM} minZoom={1} zoomSnap={0.25} worldCopyJump zoomControl={false}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <ZoomControl position="topright" zoomInTitle="Zoom in" zoomOutTitle="Zoom out" />
        {spots.map((spot) => (
          <Pin key={spot.id} spot={spot} selected={spot.id === selectedId} onSelect={onSelect} />
        ))}
        {draft && <DraftPin at={draft} onMove={onPick} />}
        <Behavior
          selected={spots.find((spot) => spot.id === selectedId)}
          picking={picking}
          onPick={onPick}
          onCenterChange={onCenterChange}
          onLocateError={onLocateError}
        />
      </MapContainer>
    </div>
  )
}
