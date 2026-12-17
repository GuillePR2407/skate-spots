const KEY = 'skate-spots:import-declined'

/** Con el almacenamiento bloqueado se vuelve a preguntar, que es mejor que fallar. */
export function wasDeclined(): boolean {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}

export function setDeclined(declined: boolean) {
  try {
    if (declined) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    // Solo se pierde la respuesta.
  }
}
