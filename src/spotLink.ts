import type { Spot } from './spots/types'

/** Solo para la web: la app móvil necesitará sus propios enlaces y su propio menú de compartir. */
const PARAM = 'spot'

export const readLinkedSpot = () => new URLSearchParams(location.search).get(PARAM)

/** Enlace limpio: sin otros parámetros que hubiera en la dirección. */
export function spotUrl(id: string): string {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set(PARAM, id)
  return url.href
}

/** Sustituye la entrada actual: mirar diez spots no debe obligar a pulsar atrás diez veces. */
export function showInAddressBar(id: string | null) {
  const url = new URL(location.href)
  if (id === null) url.searchParams.delete(PARAM)
  else url.searchParams.set(PARAM, id)
  if (url.href !== location.href) history.replaceState(history.state, '', url)
}

/** Devuelve true si ha copiado el enlace y hay que confirmarlo en pantalla. */
export async function shareSpot({ id, name }: Pick<Spot, 'id' | 'name'>): Promise<boolean> {
  const url = spotUrl(id)
  if ('share' in navigator) {
    try {
      await navigator.share({ title: name, url })
      return false
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      // El menú no está disponible: queda copiar el enlace.
    }
  }
  await navigator.clipboard.writeText(url)
  return true
}
