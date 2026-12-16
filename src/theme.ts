import { useLayoutEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
export const THEME_KEY = 'skate-spots:theme'

/** Con el almacenamiento bloqueado la elección dura hasta recargar. */
function readChoice(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

function saveChoice(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // No es grave: solo se pierde la preferencia.
  }
}

/** Sigue el tema del sistema hasta que la persona elige uno. */
export function useTheme() {
  const [system] = useState(() => window.matchMedia('(prefers-color-scheme: dark)'))
  const [systemDark, setSystemDark] = useState(system.matches)
  const [choice, setChoice] = useState(readChoice)
  const theme: Theme = choice ?? (systemDark ? 'dark' : 'light')

  useLayoutEffect(() => {
    const onChange = () => setSystemDark(system.matches)
    system.addEventListener('change', onChange)
    return () => system.removeEventListener('change', onChange)
  }, [system])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return {
    theme,
    toggle() {
      const next = theme === 'dark' ? 'light' : 'dark'
      saveChoice(next)
      setChoice(next)
    },
  }
}
