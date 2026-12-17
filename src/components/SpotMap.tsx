import L from 'leaflet'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createPortal } from 'react-dom'
import { MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import { prefersStill } from '../motion'
import { START_CENTER } from '../spots/curated'
import { pickFeatured } from '../spots/featured'
import type { Coordinates, Spot } from '../spots/types'
import { isNarrow } from '../screen'
import { shapeStyle } from '../shapes'
import type { Theme } from '../theme'
import SpotImage from './SpotImage'
import UserLocation from './UserLocation'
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
  /** Se ha pulsado el mapa, fuera de los marcadores y sin estar eligiendo un punto. */
  onTap(): void
  /** Ficha que flota sobre el mapa y que en móvil tapa la parte de abajo. */
  overlay: RefObject<HTMLElement | null>
  /** En móvil, el panel abierto tapa la parte de abajo mientras se mira un spot. */
  behindPanel: boolean
  /** Centro de la parte visible del mapa. Avisa al terminar cada movimiento, no durante el arrastre. */
  onCenterChange(center: Coordinates): void
  onLocateError(): void
  /** Dónde está quien mira el mapa, cuando ha pulsado "Locate me". */
  onUserMove(at: Coordinates | null): void
  /** Identificadores de las paradas, en orden. Con null no se está eligiendo una ruta. */
  route: readonly string[] | null
}

const START_ZOOM = 13
const SPOT_ZOOM = 15

/** Parte de la pantalla que ocupa en móvil el panel abierto. La misma que --sheet en styles.css. */
const SHEET = 0.72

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

/** Lo que tarda Leaflet en hacer aparecer las imágenes del mapa ya cargadas, con algo de margen. */
const TILE_FADE = 300

/** Al cambiar de tema, el mapa anterior se queda debajo hasta que el nuevo se ve del todo. */
function Tiles({ theme }: { theme: Theme }) {
  const [loaded, setLoaded] = useState(theme)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [theme])
  return [...new Set([loaded, theme])].map((name) => (
    <TileLayer
      key={name}
      url={TILES[name]}
      maxZoom={20}
      attribution={ATTRIBUTION}
      zIndex={name === theme ? 2 : 1}
      eventHandlers={{
        load: () => {
          if (name !== theme || loaded === theme) return
          clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setLoaded(theme), TILE_FADE)
        },
      }}
    />
  ))
}

function Pin({ spot, selected, featured, stop, onSelect }: {
  spot: Spot
  selected: boolean
  /** Es el más cercano al centro: se ve en grande, con su imagen y su nombre. */
  featured: boolean
  /** Su número en la ruta, desde 1. */
  stop?: number
  onSelect(id: string): void
}) {
  // El icono no depende de si está elegido: al cambiarlo, Leaflet crea otro elemento y no habría transición.
  const icon = useMemo(
    () =>
      L.divIcon({
        className: `pin pin-${spot.source} pin-${spot.status}`,
        html: '<span class="dot"></span>',
        iconSize: [32, 32],
      }),
    [spot.source, spot.status],
  )
  const marker = useRef<L.Marker>(null)
  const [host, setHost] = useState<HTMLElement | null>(null)
  // La pegatina se crea la primera vez que hace falta y se queda, para que también pueda encoger al salir.
  const [everFeatured, setEverFeatured] = useState(featured)
  if (featured && !everFeatured) setEverFeatured(true)

  // Leaflet deja los marcadores en el orden de tabulación, pero no los activa con el teclado.
  useEffect(() => {
    const element = marker.current?.getElement()
    if (!element) return
    setHost(element)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      onSelect(spot.id)
    }
    element.addEventListener('keydown', onKey)
    return () => element.removeEventListener('keydown', onKey)
  }, [icon, spot.id, onSelect])

  useEffect(() => {
    host?.classList.toggle('pin-selected', selected)
  }, [host, selected])

  useEffect(() => {
    if (stop === undefined) host?.removeAttribute('data-stop')
    else host?.setAttribute('data-stop', String(stop))
  }, [host, stop])

  return (
    <>
      <Marker
        ref={marker}
        position={[spot.lat, spot.lng]}
        icon={icon}
        title={spot.name}
        zIndexOffset={selected || featured || stop ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(spot.id) }}
      />
      {host &&
        everFeatured &&
        createPortal(
          // El marcador ya dice el nombre en su título.
          <span className={featured ? 'sticker shown' : 'sticker'} style={shapeStyle(spot.type)} aria-hidden="true">
            <span className="sticker-shape">
              <SpotImage spot={spot} square />
            </span>
            <span className="sticker-name">{spot.name}</span>
          </span>,
          host,
        )}
    </>
  )
}

/** Hueco que necesita la pegatina alrededor del marcador, en píxeles. */
const ROOM = { narrow: { side: 84, above: 175 }, wide: { side: 115, above: 230 } }

/** Los marcadores. El más cercano al centro se ve en grande y va cambiando mientras se mueve el mapa. */
function Pins({ spots, selectedId, picking, route, onSelect }: Pick<SpotMapProps, 'spots' | 'selectedId' | 'picking' | 'route' | 'onSelect'>) {
  const [nearest, setNearest] = useState<string | null>(null)
  const frame = useRef(0)
  const map = useMap()
  const update = useCallback(() => {
    const { x, y } = map.getSize()
    const { side, above } = isNarrow() ? ROOM.narrow : ROOM.wide
    const points = spots.map(({ id, lat, lng }) => {
      const point = map.latLngToContainerPoint([lat, lng])
      return { id, x: point.x, y: point.y }
    })
    const area = { left: side, right: x - side, top: above, bottom: y - 24 }
    setNearest((current) => pickFeatured(points, area, { x: x / 2, y: y / 2 }, current))
  }, [map, spots])

  useMapEvents({
    move: () => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(update)
    },
    resize: update,
  })
  useEffect(() => {
    frame.current = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame.current)
  }, [update])

  // Con un spot elegido, su imagen ya está en la ficha. Al elegir una ruta taparía otros spots.
  const featured = selectedId === null && !picking && !route ? nearest : null
  return spots.map((spot) => (
    <Pin
      key={spot.id}
      spot={spot}
      selected={spot.id === selectedId}
      featured={spot.id === featured}
      stop={route?.includes(spot.id) ? route.indexOf(spot.id) + 1 : undefined}
      onSelect={onSelect}
    />
  ))
}

const DRAFT_ICON = L.divIcon({ className: 'pin pin-draft', html: '<span class="dot"></span>', iconSize: [32, 32] })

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

/** Píxeles tapados por la ficha. Si solo ocupa una esquina, no cuenta. */
function coveredByCard(map: L.Map, card: HTMLElement | null): number {
  if (!card || card.offsetWidth < map.getSize().x * 0.7) return 0
  // offsetTop ya es el definitivo mientras la ficha entra deslizándose.
  return Math.max(0, map.getSize().y - card.offsetTop)
}

/** Píxeles tapados en móvil por el panel abierto, aunque todavía se esté desplegando. */
function coveredByPanel(map: L.Map): number {
  if (!isNarrow()) return 0
  return Math.max(0, map.getContainer().getBoundingClientRect().bottom - window.innerHeight * (1 - SHEET))
}

function Behavior({ selected, draft, overlay, behindPanel, picking, onPick, onTap, onCenterChange, onLocateError, onUserMove }: {
  selected: Spot | undefined
  draft: Coordinates | null
  overlay: RefObject<HTMLElement | null>
  behindPanel: boolean
  picking: boolean
  onPick(lat: number, lng: number): void
  onTap(): void
  onCenterChange(center: Coordinates): void
  onLocateError(): void
  onUserMove(at: Coordinates | null): void
}) {
  const map = useMap()
  // Lo que hay que mantener en el centro visible cuando el mapa cambia de tamaño.
  const focus = useRef<Coordinates>(START_CENTER)
  const id = selected?.id
  const lat = selected?.lat
  const lng = selected?.lng

  // Al cerrarse, la ficha sigue un momento en pantalla, pero ya no cuenta.
  const covered = useCallback(() => {
    if (behindPanel) return coveredByPanel(map)
    return id === undefined ? 0 : coveredByCard(map, overlay.current)
  }, [map, overlay, behindPanel, id])

  const reportCenter = useCallback(() => {
    const { x, y } = map.getSize()
    const center = map.containerPointToLatLng([x / 2, (y - covered()) / 2])
    focus.current = { lat: center.lat, lng: center.lng }
    onCenterChange(focus.current)
  }, [map, covered, onCenterChange])

  /** Lleva un punto al centro de la parte que se ve, con `hidden` píxeles tapados por abajo. */
  const showAt = useCallback(
    (target: Coordinates, zoom: number, hidden: number, animate = !prefersStill()) => {
      const center = map.unproject(map.project(target, zoom).add([0, hidden / 2]), zoom)
      if (animate) map.flyTo(center, zoom, { duration: 0.7 })
      else map.setView(center, zoom, { animate: false })
      // Si el mapa cambia de tamaño a mitad del vuelo, hay que acabar en el destino.
      focus.current = target
    },
    [map],
  )

  useMapEvents({
    click: ({ latlng }) => {
      if (picking) onPick(latlng.lat, latlng.lng)
      else onTap()
    },
    moveend: reportCenter,
  })

  useEffect(() => {
    if (id === undefined || lat === undefined || lng === undefined) {
      // Al cerrarse la ficha cambia la parte visible aunque el mapa no se mueva.
      reportCenter()
      return
    }
    showAt({ lat, lng }, Math.max(map.getZoom(), SPOT_ZOOM), covered())
  }, [map, id, lat, lng, reportCenter, showAt, covered])

  // En móvil, el formulario tapa casi todo el mapa: el punto elegido se lleva a la parte que se ve.
  // Solo al abrirlo: si después se elige otro punto, el mapa no se mueve.
  const start = useRef(draft)
  useEffect(() => {
    start.current = draft
  }, [draft])
  const placed = draft !== null
  useEffect(() => {
    const hidden = coveredByPanel(map)
    if (placed && start.current && hidden > 0) showAt(start.current, map.getZoom(), hidden)
  }, [map, placed, showAt])

  // Leaflet no detecta solo los cambios de tamaño, como girar el móvil.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = map.getContainer()
      if (map.getSize().equals([clientWidth, clientHeight])) return
      const target = focus.current
      map.invalidateSize({ pan: false })
      showAt(target, map.getZoom(), covered(), false)
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, showAt, covered])

  return <UserLocation onShow={(at, zoom) => showAt(at, zoom, covered())} onMove={onUserMove} onError={onLocateError} />
}

export default function SpotMap(props: SpotMapProps) {
  const { theme, spots, selectedId, overlay, behindPanel, picking, draft, onSelect, onPick, onTap, onCenterChange, onLocateError, onUserMove, route } = props
  return (
    <div className={picking ? 'map picking' : 'map'}>
      <MapContainer center={START_CENTER} zoom={START_ZOOM} minZoom={1} zoomSnap={0.25} worldCopyJump zoomControl={false}>
        <Tiles theme={theme} />
        <ZoomControl position="topright" zoomInTitle="Zoom in" zoomOutTitle="Zoom out" />
        <Pins spots={spots} selectedId={selectedId} picking={picking} route={route} onSelect={onSelect} />
        {draft && <DraftPin at={draft} onMove={onPick} />}
        <Behavior
          selected={spots.find((spot) => spot.id === selectedId)}
          draft={draft}
          overlay={overlay}
          behindPanel={behindPanel}
          picking={picking}
          onPick={onPick}
          onTap={onTap}
          onCenterChange={onCenterChange}
          onLocateError={onLocateError}
          onUserMove={onUserMove}
        />
      </MapContainer>
    </div>
  )
}
