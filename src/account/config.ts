/** Datos públicos del proyecto de Supabase: identifican la aplicación, no dan acceso a los datos. */
export const SUPABASE_URL = 'https://fenvomiplaolqogvjggr.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY: string = 'sb_publishable_Hmgu6l5buyiY0krLoDLBgw_-z8eoMWV'

/** Ocultas en la web publicada mientras no haya página de privacidad con un contacto (docs/accounts.md). */
const HIDDEN_ON = 'skate-spots.guillempr2003.workers.dev'

export const accountsEnabled = () => SUPABASE_PUBLISHABLE_KEY !== '' && location.hostname !== HIDDEN_ON
