import { afterEach, expect, test, vi } from 'vitest'
import { shareSpot, spotUrl } from './spotLink'

const spot = { id: 'macba', name: 'MACBA' }
const browser = (parts: object) => vi.stubGlobal('navigator', parts)
afterEach(() => vi.unstubAllGlobals())

test('el enlace lleva el id del spot', () => expect(new URL(spotUrl('a b')).searchParams.get('spot')).toBe('a b'))

test('usa el menú de compartir del móvil si existe', async () => {
  const share = vi.fn(async () => {})
  browser({ share })
  expect(await shareSpot(spot)).toBe(false)
  expect(share).toHaveBeenCalledWith({ title: 'MACBA', url: spotUrl('macba') })
})
test('cancelar el menú no es un error', async () => {
  browser({ share: async () => { throw new DOMException('', 'AbortError') } })
  expect(await shareSpot(spot)).toBe(false)
})
test('si no hay menú, copia el enlace', async () => {
  const writeText = vi.fn(async () => {})
  browser({ clipboard: { writeText } })
  expect(await shareSpot(spot)).toBe(true)
  expect(writeText).toHaveBeenCalledWith(spotUrl('macba'))
})
test('si no se puede copiar, falla', async () => {
  browser({})
  await expect(shareSpot(spot)).rejects.toThrow()
})
