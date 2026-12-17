/** Datos públicos del proyecto de Supabase: identifican la aplicación, no dan acceso a los datos. */
export const SUPABASE_URL = 'https://fenvomiplaolqogvjggr.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY: string = 'sb_publishable_Hmgu6l5buyiY0krLoDLBgw_-z8eoMWV'

/** Ocultas en la web publicada mientras no haya página de privacidad con un contacto (docs/accounts.md). */
export const HIDDEN_ON = 'skate-spots.guillempr2003.workers.dev'

/**
 * Abrir la web publicada con "?sign-in" enseña el botón en ese navegador. No protege nada: quién puede entrar
 * lo decide la lista de cuentas de prueba de Google.
 */
const REVEAL_PARAM = 'sign-in'
const REVEAL_KEY = 'skate-spots:sign-in'

function isRevealed(): boolean {
  const url = new URL(location.href)
  const asked = url.searchParams.has(REVEAL_PARAM)
  if (asked) {
    url.searchParams.delete(REVEAL_PARAM)
    history.replaceState(history.state, '', url)
  }
  try {
    if (asked) localStorage.setItem(REVEAL_KEY, '1')
    return asked || localStorage.getItem(REVEAL_KEY) !== null
  } catch {
    return asked
  }
}

export const accountsEnabled = (hostname: string = location.hostname) =>
  SUPABASE_PUBLISHABLE_KEY !== '' && (hostname !== HIDDEN_ON || isRevealed())
