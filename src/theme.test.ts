import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { THEME_KEY, useTheme } from './theme'

/** Simula la preferencia del sistema y permite cambiarla. */
function system(dark: boolean) {
  const query = Object.assign(new EventTarget(), { matches: dark })
  vi.spyOn(window, 'matchMedia').mockReturnValue(query as unknown as MediaQueryList)
  return (next: boolean) => {
    query.matches = next
    query.dispatchEvent(new Event('change'))
  }
}
const applied = () => document.documentElement.dataset.theme

beforeEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('sin elección previa sigue al sistema, también si cambia', () => {
  const change = system(true)
  const { result } = renderHook(() => useTheme())
  expect(result.current.theme).toBe('dark')
  act(() => change(false))
  expect(result.current.theme).toBe('light')
  expect(applied()).toBe('light')
})

test('la elección manda sobre el sistema y sobrevive a recargar', () => {
  const change = system(true)
  const first = renderHook(() => useTheme())
  act(() => first.result.current.toggle())
  expect(applied()).toBe('light')
  act(() => change(true))
  expect(applied()).toBe('light')
  first.unmount()
  expect(renderHook(() => useTheme()).result.current.theme).toBe('light')
})

test('ignora un valor guardado que no conoce', () => {
  system(true)
  localStorage.setItem(THEME_KEY, 'azul')
  expect(renderHook(() => useTheme()).result.current.theme).toBe('dark')
})

test('funciona aunque el almacenamiento esté bloqueado', () => {
  system(false)
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  const { result } = renderHook(() => useTheme())
  act(() => result.current.toggle())
  expect(result.current.theme).toBe('dark')
})
