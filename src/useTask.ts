import { useState } from 'react'
import { messageFor } from './userError'

/** Una acción que llama al servidor: si está en marcha y qué decir si falla. */
export function useTask() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      console.warn(cause)
      setError(messageFor(cause, failure))
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}
