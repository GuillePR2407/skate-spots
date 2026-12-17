import L from 'leaflet'
import { useState } from 'react'
import { Circle, Marker, useMapEvents } from 'react-leaflet'
import type { Coordinates } from '../spots/types'
import Icon from './Icon'

const ZOOM = 14
const TIMEOUT = 20_000
const PERMISSION_DENIED = 1

const DOT = L.divIcon({ className: 'me', iconSize: [22, 22] })

interface Position extends Coordinates {
  /** Metros. */
  accuracy: number
}

/**
 * Dónde está quien mira el mapa. Solo se pide al pulsar el botón; desde entonces el punto se mueve con la
 * persona. La posición no sale de esta página: ni se guarda ni se envía.
 */
export default function UserLocation({ onShow, onMove, onError }: {
  /** Llevar el mapa a la posición. Solo al pulsar: mientras se camina, el mapa no se mueve solo. */
  onShow(at: Coordinates, zoom: number): void
  /** La posición ha cambiado, o null si ya no se sabe. */
  onMove(at: Coordinates | null): void
  onError(): void
}) {
  const [position, setPosition] = useState<Position | null>(null)
  const [waiting, setWaiting] = useState(false)

  const map = useMapEvents({
    locationfound: ({ latlng, accuracy }) => {
      const next = { lat: latlng.lat, lng: latlng.lng, accuracy }
      setPosition(next)
      onMove({ lat: next.lat, lng: next.lng })
      if (!waiting) return
      setWaiting(false)
      show(next)
    },
    locationerror: ({ code }) => {
      // En un túnel o entre edificios se pierde la señal un momento: vale la última posición.
      if (position && code !== PERMISSION_DENIED) return
      map.stopLocate()
      setPosition(null)
      onMove(null)
      setWaiting(false)
      onError()
    },
  })

  /** Con poca precisión se aleja lo necesario para que quepa todo el círculo. */
  function show({ lat, lng, accuracy }: Position) {
    onShow({ lat, lng }, Math.min(map.getBoundsZoom(L.latLng(lat, lng).toBounds(accuracy * 2)), ZOOM))
  }

  function locate() {
    if (position) return show(position)
    if (waiting) return
    setWaiting(true)
    map.locate({ watch: true, enableHighAccuracy: true, timeout: TIMEOUT })
  }

  return (
    <>
      {position && (
        <>
          <Circle center={position} radius={position.accuracy} interactive={false} className="me-accuracy" />
          {/* Por encima de todo, pero sin estorbar: las pulsaciones pasan a lo que tenga debajo. */}
          <Marker position={position} icon={DOT} interactive={false} keyboard={false} alt="You are here" zIndexOffset={5000} />
        </>
      )}
      <button
        type="button"
        className="locate"
        // Sin desactivarlo: quien usa el teclado perdería el foco.
        aria-busy={waiting}
        // Leaflet escucha en el contenedor: sin esto, el botón contaría como pulsar en el mapa.
        ref={(button) => {
          if (button) L.DomEvent.disableClickPropagation(button)
        }}
        onClick={locate}
      >
        <Icon name="locate" />
        {waiting ? 'Locating…' : 'Locate me'}
      </button>
    </>
  )
}
