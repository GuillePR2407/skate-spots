import { beforeEach, expect, test, vi } from 'vitest'
import { HIDDEN_ON, accountsEnabled } from './config'

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
})

test('las cuentas se ven en local y en las versiones de prueba, pero no en la web publicada', () => {
  expect(accountsEnabled('localhost')).toBe(true)
  expect(accountsEnabled(`920fcba1-${HIDDEN_ON}`)).toBe(true)
  expect(accountsEnabled(HIDDEN_ON)).toBe(false)
})

test('la entrada oculta las activa en este navegador y se quita de la dirección', () => {
  history.replaceState(null, '', '/?spot=macba&sign-in')
  expect(accountsEnabled(HIDDEN_ON)).toBe(true)
  expect(location.search).toBe('?spot=macba')
  expect(accountsEnabled(HIDDEN_ON)).toBe(true)
  localStorage.clear()
  expect(accountsEnabled(HIDDEN_ON)).toBe(false)
})

test('con el almacenamiento bloqueado vale para esta visita', () => {
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  history.replaceState(null, '', '/?sign-in')
  expect(accountsEnabled(HIDDEN_ON)).toBe(true)
  blocked.mockRestore()
})
