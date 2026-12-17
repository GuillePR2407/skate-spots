import { useState } from 'react'
import type { ReactNode } from 'react'
import { photoUrl } from '../spots/photos'
import type { Obstacle, Spot } from '../spots/types'

/** Cada obstáculo se dibuja de perfil en 48 × 48, apoyado en la línea de abajo. */
const DRAWINGS: Record<Obstacle, ReactNode> = {
  ledge: (
    <>
      <path className="solid" d="M2 33h44v15H2z" />
      <path className="edge" d="M2 33h44v4H2z" />
    </>
  ),
  stairs: <path className="solid" d="M2 48V18h12v7.5h10V33h10v7.5h12V48z" />,
  rail: <path className="bar" d="M10 48V17M38 48V31M3 13l42 22" />,
  hubba: (
    <>
      <path className="solid" d="M2 48V14h12l32 22v12z" />
      <path className="edge" d="M2 14h12l32 22v5L13 18.5H2z" />
    </>
  ),
  bank: <path className="solid" d="M1 48 45 22h3v26z" />,
  'manual-pad': (
    <>
      <path className="solid" d="M1 41h46v7H1z" />
      <path className="edge" d="M1 41h46v2.5H1z" />
    </>
  ),
  gap: (
    <>
      <path className="solid" d="M0 32h14v16H0zM34 32h14v16H34z" />
      <path className="flight" d="M9 25Q24 4 39 25" />
    </>
  ),
  ramp: (
    <>
      <path className="solid" d="M2 48Q34 46 38 12h10v36z" />
      <path className="edge" d="M36 11h12v3.5H36z" />
    </>
  ),
  bowl: (
    <>
      <path className="solid" d="M0 18h5C7 42 15 44 24 44s17-2 19-26h5v30H0z" />
      <path className="edge" d="M0 17h7v3H0zM41 17h7v3h-7z" />
    </>
  ),
}

const WIDTH = 160
const GROUND = 92
const MAX_DRAWINGS = 3

/** Número estable a partir del id: cada spot se ve siempre igual. */
const numberFrom = (id: string) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7)

function Skateboard({ x, scale }: { x: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${GROUND + 14}) scale(${scale})`}>
      <path className="deck" d="M-15-9q3 3 6 3H9q3 0 6-3" />
      <circle className="wheel" cx="-8" cy="-2" r="2.6" />
      <circle className="wheel" cx="8" cy="-2" r="2.6" />
    </g>
  )
}

interface Props {
  spot: Pick<Spot, 'id' | 'type' | 'obstacles' | 'photos'>
  /** Encuadre cuadrado y con aire alrededor, para recortarlo con una forma sin cortar los obstáculos. */
  square?: boolean
}

/** Imagen de un spot: su primera foto en pequeño o, si no tiene o no se puede cargar, un dibujo. */
export default function SpotImage({ spot, square }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  const cover = spot.photos?.[0]
  if (cover === undefined || cover === failed) return <SpotDrawing spot={spot} square={square} />
  return <img className="spot-image" src={photoUrl(cover, 'small')} alt="" loading="lazy" onError={() => setFailed(cover)} />
}

/** Los obstáculos del spot sobre el color de su tipo (styles.css). */
function SpotDrawing({ spot, square = false }: Props) {
  const number = numberFrom(spot.id)
  const shown = spot.obstacles.slice(0, MAX_DRAWINGS)
  const slot = WIDTH / (shown.length + 0.4)
  const scale = Math.min(1.8, (slot * 0.9) / 48)
  return (
    <svg
      className={`spot-image spot-image-${spot.type}`}
      viewBox={square ? '-14 -46 188 188' : `0 0 ${WIDTH} 120`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      {/* El fondo sobra por todos lados: así llena cualquier proporción sin recortar los obstáculos. */}
      <rect className="backdrop" x="-400" y="-400" width="960" height="900" />
      {/* Del derecho o del revés, para que dos spots parecidos no sean iguales. */}
      <g transform={number % 2 ? `translate(${WIDTH} 0) scale(-1 1)` : undefined}>
        <path className="ground" d={`M-400 ${GROUND}h960v80h-960z`} />
        <path className="joint" d={`M-60 ${GROUND}l-60 56M-14 ${GROUND}l-44 56M34 ${GROUND}l-28 56M88 ${GROUND}l-8 56M140 ${GROUND}l16 56M190 ${GROUND}l40 56`} />
        {shown.map((obstacle, index) => {
          const x = slot * (index + 0.7) - 24 * scale
          return (
            <g key={obstacle} transform={`translate(${x} ${GROUND - 48 * scale}) scale(${scale})`}>
              {DRAWINGS[obstacle]}
            </g>
          )
        })}
        {shown.length > 0 ? <Skateboard x={30 + (number % 90)} scale={0.8} /> : <Skateboard x={80} scale={2.6} />}
      </g>
    </svg>
  )
}
