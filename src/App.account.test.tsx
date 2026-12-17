import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import type { Account, AccountService } from './account/service'
import type { SpotMapProps } from './components/SpotMap'
import { STORAGE_KEY, createLocalRepository } from './spots/repository'
import type { PendingProposal, Spot } from './spots/types'
import { macba, mine } from './test-spots'
import { UserError } from './userError'

vi.mock('./components/SpotMap', () => ({
  default: ({ spots, picking, onPick }: SpotMapProps) => (
    <div data-testid="map">
      {spots.map((s) => <p key={s.id}>{s.name}</p>)}
      {picking && <button onClick={() => onPick(41.38, 2.16)}>punto</button>}
    </div>
  ),
}))

// jsdom no sabe abrir imágenes: reducirlas se comprueba en un navegador.
const { shrunk } = vi.hoisted(() => ({ shrunk: { large: new Blob(['grande']), small: new Blob(['x']) } }))
vi.mock('./shrinkPhoto', () => ({ shrinkPhoto: async () => shrunk }))

const waiting: PendingProposal[] = []
const ready: Account = { kind: 'ready', email: 'ana@example.com' }
const unfinished: Account = { ...ready, kind: 'unfinished' }
const own: Spot = { ...mine, id: 'own', name: 'De mi cuenta' }
const onMap = () => within(screen.getByTestId('map')).queryAllByText(/./, { selector: 'p' }).map((p) => p.textContent)
const inBrowser = () => (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Spot[]).map((s) => s.name)
const keepInBrowser = (...spots: Spot[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(spots))
const SUGGESTED = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const PHOTO = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
let catalogue = [macba]
const repository = createLocalRepository(localStorage, async () => catalogue)
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 2, name })

async function start(initial: Account, changes: Partial<Omit<AccountService, 'spots' | 'review' | 'photos'>> = {}) {
  let end = () => {}
  const saved = new Map<string, Spot>([[own.id, own]])
  const service = {
    spots: {
      list: vi.fn(async () => [...saved.values()]),
      save: vi.fn<AccountService['spots']['save']>(async (id, draft) => {
        const spot: Spot = { ...draft, id, source: 'user' }
        saved.set(id, spot)
        return spot
      }),
      remove: vi.fn(async (id: string) => void saved.delete(id)),
      propose: vi.fn(async (id: string) => void saved.set(id, { ...saved.get(id)!, proposal: { state: 'pending' } })),
      withdraw: vi.fn(async (id: string) => void saved.set(id, { ...saved.get(id)!, proposal: undefined })),
    },
    review: {
      list: vi.fn(async () => [...waiting]),
      approve: vi.fn<AccountService['review']['approve']>(async () => {}),
      reject: vi.fn<AccountService['review']['reject']>(async () => {}),
      retire: vi.fn<AccountService['review']['retire']>(async () => {}),
    },
    photos: {
      add: vi.fn<AccountService['photos']['add']>(async () => PHOTO),
      remove: vi.fn(async () => {}),
    },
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
  return { service, saved, end: () => act(async () => end()) }
}

beforeEach(() => {
  localStorage.clear()
  waiting.length = 0
  catalogue = [macba]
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
  await end()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('con cuenta se ven sus spots, con una etiqueta que dice dónde están', async () => {
  keepInBrowser({ ...mine, name: 'Del navegador' })
  await start(ready)
  expect(onMap()).toEqual(['MACBA', 'De mi cuenta', 'Del navegador'])
  expect(screen.getByRole('button', { name: /De mi cuenta/ })).toHaveTextContent('Private')
  expect(screen.getByRole('button', { name: /Del navegador/ })).toHaveTextContent('Only in this browser')
  expect(screen.getByRole('button', { name: /MACBA/ })).not.toHaveTextContent(/Private|browser/)
})

test('un spot nuevo se guarda en la cuenta, y el formulario lo dice', async () => {
  const { service } = await start(ready)
  await click('Add spot')
  await click('punto')
  expect(screen.getByText(/saved in your account and only you can see it/)).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Nuevo')
  await click('Save')
  expect(await heading('Nuevo')).toBeInTheDocument()
  expect(service.spots.save).toHaveBeenCalledOnce()
  expect(inBrowser()).toEqual([])
})

test('si la cuenta está llena, lo explica y conserva lo escrito', async () => {
  const { service } = await start(ready)
  service.spots.save.mockRejectedValue(new UserError('Your account is full.'))
  await click('Add spot')
  await click('punto')
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Nuevo')
  await click('Save')
  expect(await screen.findByRole('alert')).toHaveTextContent('Your account is full.')
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Nuevo')
})

test('importar pasa los spots del navegador a la cuenta', async () => {
  keepInBrowser(mine)
  const { saved } = await start(ready)
  expect(screen.getByText(/You have 1 spot saved only in this browser/)).toBeInTheDocument()
  await click('Add it')
  await waitFor(() => expect(screen.queryByText(/saved only in this browser/)).not.toBeInTheDocument())
  expect(inBrowser()).toEqual([])
  expect(saved.has(mine.id)).toBe(true)
  expect(screen.getByRole('button', { name: /Mi bordillo/ })).toHaveTextContent('Private')
})

test('si la importación falla, avisa y los spots siguen en el navegador', async () => {
  keepInBrowser(mine)
  const { service } = await start(ready)
  service.spots.save.mockRejectedValue(new TypeError('sin conexión'))
  await click('Add it')
  expect(await screen.findByRole('alert')).toHaveTextContent('Added 0 of 1. The rest are still in this browser.')
  expect(inBrowser()).toEqual(['Mi bordillo'])
})

test('rechazar la importación no vuelve a preguntar, pero queda en la cuenta', async () => {
  keepInBrowser(mine)
  const { end } = await start(ready)
  await click('Not now')
  expect(screen.queryByText(/saved only in this browser/)).not.toBeInTheDocument()
  expect(onMap()).toContain('Mi bordillo')
  await click('Account')
  expect(screen.getByRole('button', { name: 'Add it' })).toBeInTheDocument()
  // Al acabar la sesión se olvida: la siguiente persona tiene que poder elegir.
  await end()
  expect(localStorage.getItem('skate-spots:import-declined')).toBeNull()
})

test('sin sesión no se ofrece importar ni se ponen etiquetas', async () => {
  keepInBrowser(mine)
  await start({ kind: 'signed-out' })
  expect(screen.queryByText(/saved only in this browser/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Mi bordillo/ })).not.toHaveTextContent('browser')
})

test('al salir desaparecen los spots de la cuenta, también la ficha y el formulario abiertos', async () => {
  const { end } = await start(ready)
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  await click('Edit')
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('De mi cuenta')
  await end()
  expect(document.body).not.toHaveTextContent('De mi cuenta')
  expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
  expect(onMap()).toEqual(['MACBA'])
  expect(location.search).toBe('')
})

test('una carga que termina después de salir no devuelve los spots privados', async () => {
  let respond!: (spots: Spot[]) => void
  const { service, end } = await start(ready)
  service.spots.list.mockReturnValue(new Promise((resolve) => { respond = resolve }))
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  await click('Delete')
  await click('Yes, delete')
  await end()
  await act(async () => respond([own]))
  expect(onMap()).toEqual(['MACBA'])
})

test('un enlace a un spot privado se abre cuando carga la cuenta', async () => {
  history.replaceState(null, '', '/?spot=own')
  await start(ready)
  expect(await heading('De mi cuenta')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('si la cuenta falla al abrir, avisa de que faltan los spots privados', async () => {
  await start(ready, { resume: async () => { throw new Error('503') } })
  expect(screen.getByRole('alert')).toHaveTextContent("private spots aren't here")
  expect(onMap()).toEqual(['MACBA'])
})

test('si los spots de la cuenta no cargan, no dice que el spot del enlace se haya borrado', async () => {
  history.replaceState(null, '', '/?spot=own')
  const { service } = await start({ kind: 'signed-out' }, { resume: async () => { throw new Error('503') } })
  expect(service.spots.list).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent("private spots aren't here")
  await click('Dismiss notice')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('proponer un spot exige la declaración, avisa del más cercano y se puede retirar', async () => {
  const { service } = await start(ready)
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  await click('Edit')
  await userEvent.type(screen.getByRole('textbox', { name: 'City' }), 'Barcelona')
  await userEvent.type(screen.getByRole('textbox', { name: 'Country' }), 'Spain')
  await click('Save')
  await click('Suggest for the public map')
  expect(screen.getByText(/from "MACBA"/)).toBeInTheDocument()
  await click('Send for review')
  expect(service.spots.propose).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('checkbox', { name: /public place/ }))
  await click('Send for review')
  expect(service.spots.propose).toHaveBeenCalledWith(own.id)
  expect(await screen.findByText(/We're reviewing it/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /De mi cuenta/ })).toHaveTextContent('In review')
  expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  await click('Withdraw')
  expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument()
})

test('si faltan datos, dice cuáles en vez de enviarlo', async () => {
  await start(ready)
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  await click('Suggest for the public map')
  expect(screen.getByText(/fill in: city, country/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Send for review' })).not.toBeInTheDocument()
})

test('un spot rechazado dice por qué y se puede volver a proponer', async () => {
  own.proposal = { state: 'rejected', reason: 'unsafe', note: 'Hay obras.' }
  await start(ready)
  delete own.proposal
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  expect(screen.getByText('Not accepted: safety risk. Hay obras.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Suggest again' })).toBeInTheDocument()
})

const admin: Account = { ...ready, kind: 'ready', admin: true }
const suggestion = (id: string, name: string): PendingProposal => ({
  id, createdAt: '2026-12-17T10:00:00Z', spot: { ...mine, id: `spot-${id}`, name, city: 'Girona', country: 'Spain' },
})

test('quien no es administrador no ve la revisión', async () => {
  const { service } = await start(ready)
  await click('Account')
  expect(screen.queryByRole('button', { name: /Review/ })).not.toBeInTheDocument()
  expect(service.review.list).not.toHaveBeenCalled()
})

test('el administrador corrige y aprueba; se publica lo que ve', async () => {
  waiting.push(suggestion('1', 'Plasa'), suggestion('2', 'Otro'))
  const { service } = await start(admin)
  await click('Account (2)')
  await click('Review suggestions (2)')
  expect(onMap()).toEqual(['MACBA', 'Plasa', 'Otro'])
  await click('Edit')
  await userEvent.clear(screen.getByRole('textbox', { name: 'Name' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Plaza')
  await click('Save')
  await click('Approve')
  expect(service.review.approve).toHaveBeenCalledWith('1', expect.objectContaining({ name: 'Plaza', city: 'Girona' }))
  expect(await screen.findByRole('heading', { name: 'Otro' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Review (1)' })).toBeInTheDocument()
  expect(service.spots.save).not.toHaveBeenCalled()
})

test('rechazar exige un motivo', async () => {
  waiting.push(suggestion('1', 'Plasa'))
  const { service } = await start(admin)
  await click('Account (1)')
  await click('Review suggestions (1)')
  await click('Reject')
  await click('Reject')
  expect(service.review.reject).not.toHaveBeenCalled()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Reason' }), 'Safety risk')
  await userEvent.type(screen.getByRole('textbox', { name: /Note/ }), 'Hay obras')
  await click('Reject')
  expect(service.review.reject).toHaveBeenCalledWith('1', { reason: 'unsafe', note: 'Hay obras' })
  expect(await screen.findByText('Nothing left to review.')).toBeInTheDocument()
})

test('si la propuesta ya se retiró, lo explica y sigue con las demás', async () => {
  waiting.push(suggestion('1', 'Plasa'), suggestion('2', 'Otro'))
  const { service } = await start(admin)
  await click('Account (2)')
  await click('Review suggestions (2)')
  service.review.approve.mockRejectedValue(new UserError('This suggestion was withdrawn.'))
  waiting.shift()
  await click('Approve')
  expect(await screen.findByRole('alert')).toHaveTextContent('This suggestion was withdrawn.')
  expect(screen.getByRole('heading', { name: 'Otro' })).toBeInTheDocument()
})

test('con un fallo de red, las correcciones no se pierden', async () => {
  waiting.push(suggestion('1', 'Plasa'))
  const { service } = await start(admin)
  await click('Account (1)')
  await click('Review suggestions (1)')
  await click('Edit')
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), ' Nova')
  await click('Save')
  service.review.approve.mockRejectedValue(new TypeError('sin conexión'))
  await click('Approve')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't approve it")
  expect(screen.getByRole('heading', { name: 'Plasa Nova' })).toBeInTheDocument()
})

test('el administrador retira un spot propuesto, pero no los del catálogo', async () => {
  catalogue = [macba, { ...macba, id: SUGGESTED, name: 'Propuesto' }]
  const { service } = await start(admin)
  await userEvent.click(screen.getByRole('button', { name: /MACBA/ }))
  expect(screen.queryByRole('button', { name: 'Remove from the map' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Propuesto/ }))
  await click('Remove from the map')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Reason' }), 'Private property')
  await click('Remove')
  expect(service.review.retire).toHaveBeenCalledWith(SUGGESTED, { reason: 'private-property', note: '' })
  await waitFor(() => expect(onMap()).not.toContain('Propuesto'))
})

test('al acabar la sesión se cierra la revisión', async () => {
  waiting.push(suggestion('1', 'Plasa'))
  const { end } = await start(admin)
  await click('Account (1)')
  await click('Review suggestions (1)')
  await end()
  expect(document.body).not.toHaveTextContent('Plasa')
})

const pickPhoto = () => userEvent.upload(screen.getByLabelText('Choose photo'), new File(['x'], 'foto.jpg', { type: 'image/jpeg' }))
const openMacba = () => userEvent.click(screen.getByRole('button', { name: /MACBA/ }))

test('solo el administrador puede añadir fotos, y solo a los spots públicos', async () => {
  const { end } = await start(admin)
  await userEvent.click(screen.getByRole('button', { name: /De mi cuenta/ }))
  expect(screen.queryByLabelText('Choose photo')).not.toBeInTheDocument()
  await openMacba()
  expect(screen.getByLabelText('Take photo')).toBeInTheDocument()
  await end()
  expect(screen.queryByLabelText('Choose photo')).not.toBeInTheDocument()
})

test('una cuenta normal no ve los botones de fotos', async () => {
  await start(ready)
  await openMacba()
  expect(screen.queryByLabelText('Choose photo')).not.toBeInTheDocument()
})

test('la foto subida se ve al momento y se puede quitar', async () => {
  const { service } = await start(admin)
  await openMacba()
  await pickPhoto()
  expect(service.photos.add).toHaveBeenCalledWith('macba', shrunk)
  expect(await screen.findByRole('img', { name: 'MACBA, photo 1 of 1' })).toHaveAttribute('src', `/api/photos/${PHOTO}/large.jpg`)
  await click('Remove photo')
  await click('Yes, remove')
  expect(service.photos.remove).toHaveBeenCalledWith(PHOTO)
  expect(await screen.findByText('No photo yet')).toBeInTheDocument()
})

test('si falla la subida, se puede repetir sin hacer otra foto', async () => {
  const { service } = await start(admin)
  await openMacba()
  service.photos.add.mockRejectedValueOnce(new TypeError('sin conexión'))
  await pickPhoto()
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't upload the photo")
  await click('Try again')
  expect(await screen.findByRole('img', { name: /MACBA/ })).toBeInTheDocument()
  expect(service.photos.add).toHaveBeenCalledTimes(2)
})
