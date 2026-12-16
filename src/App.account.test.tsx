import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import type { Account, AccountService } from './account/service'
import { createLocalRepository } from './spots/repository'
import { macba } from './test-spots'

vi.mock('./components/SpotMap', () => ({ default: () => null }))

const ready: Account = { kind: 'ready', email: 'ana@example.com' }
const unfinished: Account = { ...ready, kind: 'unfinished' }
const repository = createLocalRepository(localStorage, async () => [macba])
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 2, name })

async function start(initial: Account, changes: Partial<AccountService> = {}) {
  let end = () => {}
  const service = {
    resume: vi.fn(async () => initial),
    signIn: vi.fn(async () => {}),
    create: vi.fn(async () => ready),
    signOut: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    onSignedOut: (listener: () => void) => { end = listener; return () => {} },
    ...changes,
  }
  render(<App repository={repository} accounts={service} />)
  await act(async () => {})
  return { service, end: () => act(() => end()) }
}

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

test('sin cuentas activadas no hay botón', async () => {
  render(<App repository={repository} accounts={null} />)
  await screen.findByText(/^1 spot /)
  expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument()
})

test('entrar lleva a Google y se puede volver al mapa', async () => {
  const { service } = await start({ kind: 'signed-out' })
  expect(screen.getByRole('button', { name: /MACBA/ })).toBeInTheDocument()
  await click('Sign in')
  expect(screen.getByRole('link', { name: 'How we use your data' })).toHaveAttribute('href', '/privacy.html')
  await click('Continue with Google')
  expect(service.signIn).toHaveBeenCalled()
  await click('Back to the spots')
  expect(screen.getByRole('button', { name: /MACBA/ })).toBeInTheDocument()
})

test('avisa si no se puede abrir Google', async () => {
  await start({ kind: 'signed-out' }, { signIn: async () => { throw new Error() } })
  await click('Sign in')
  await click('Continue with Google')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't open Google")
})

test('la primera vez no crea la cuenta sin declarar la edad', async () => {
  const { service } = await start(unfinished)
  await heading('One last step')
  await click('Create account')
  expect(service.create).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('checkbox', { name: "I'm 16 or older" }))
  await click('Create account')
  expect(service.create).toHaveBeenCalledOnce()
  await click('Account')
  expect(await heading('Your account')).toBeInTheDocument()
})

test('cancelar la primera vez borra los datos de Google', async () => {
  const { service } = await start(unfinished)
  await click('Cancel')
  expect(service.remove).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('salir', async () => {
  const { service } = await start(ready)
  await click('Account')
  expect(screen.getByText('Signed in as ana@example.com.')).toBeInTheDocument()
  await click('Sign out')
  expect(service.signOut).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('borrar la cuenta pide confirmación', async () => {
  const { service } = await start(ready)
  await click('Account')
  await click('Delete account')
  await click('No, keep it')
  expect(service.remove).not.toHaveBeenCalled()
  await click('Delete account')
  await click('Yes, delete my account')
  expect(service.remove).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('si no se puede borrar, avisa y la cuenta sigue ahí', async () => {
  await start(ready, { remove: async () => { throw new Error() } })
  await click('Account')
  await click('Delete account')
  await click('Yes, delete my account')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't delete your account")
  expect(screen.getByText('Signed in as ana@example.com.')).toBeInTheDocument()
})

test('si la cuenta no responde, el mapa funciona y se puede reintentar', async () => {
  const resume = vi.fn<AccountService['resume']>(async () => ready).mockRejectedValueOnce(new Error('503'))
  await start(ready, { resume })
  expect(screen.getByRole('button', { name: /MACBA/ })).toBeInTheDocument()
  await click('Sign in')
  await click('Try again')
  expect(await heading('Your account')).toBeInTheDocument()
})

test('si la sesión acaba, vuelve a ofrecer entrar', async () => {
  const { end } = await start(ready)
  end()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})
