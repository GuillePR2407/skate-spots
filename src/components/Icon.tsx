const PATHS = {
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  directions: 'M5 20v-6a4 4 0 0 1 4-4h10M14 5l5 5-5 5',
  list: 'M4 7h16M4 12h16M4 17h10',
  locate: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z',
  map: 'M9 4 3 7v13l6-3 6 3 6-3V4l-6 3-6-3ZM9 4v13M15 7v13',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
}

/** Icono decorativo: el botón lleva siempre su texto o su etiqueta. */
export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
