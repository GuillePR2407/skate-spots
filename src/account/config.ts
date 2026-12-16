/** Datos públicos del proyecto de Supabase: identifican la aplicación, no dan acceso a los datos. */
export const SUPABASE_URL = 'https://fenvomiplaolqogvjggr.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY: string = ''

/** Las cuentas siguen ocultas en la web publicada hasta que guarden spots (fase 2b, entrega 3). */
const HIDDEN_ON = 'skate-spots.guillempr2003.workers.dev'

export const accountsEnabled = () => SUPABASE_PUBLISHABLE_KEY !== '' && location.hostname !== HIDDEN_ON
