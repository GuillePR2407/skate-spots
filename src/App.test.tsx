import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import type { SpotMapProps } from './components/SpotMap'
import { createLocalRepository } from './spots/repository'
import type { SpotRepository } from './spots/repository'
import { macba, mine } from './test-spots'

// Leaflet necesita un navegador real; aquí solo importa qué recibe y qué comunica el mapa.
vi.mock('./components/SpotMap', () => ({
  default: ({ spots, picking, draft, onPick, onTap, onCenterChange, onLocateError, onUserMove }: SpotMapProps) => (
    <div data-testid="map">
      <ul>{spots.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
      {draft && <p>punto provisional {draft.lat},{draft.lng}</p>}
      {picking && <button onClick={() => onPick(41.38, 2.16)}>punto</button>}
      {picking && <button onClick={() => onPick(40.4, -3.7)}>otro punto</button>}
      <button onClick={() => onCenterChange({ lat: 51.5, lng: -0.11 })}>mover a Londres</button>
      <button onClick={onTap}>tocar el mapa</button>
      <button onClick={() => onUserMove({ lat: 41.38, lng: 2.5 })}>estoy al este</button>
      <button onClick={onLocateError}>fallo ubicación</button>
    </div>
  ),
}))

const southbank = { ...macba, id: 'southbank', name: 'Southbank', city: 'London', lat: 51.5, lng: -0.11, type: 'street' as const }
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const search = () => screen.getByRole('searchbox')
const onMap = () => within(screen.getByTestId('map')).queryAllByRole('listitem').map((li) => li.textContent)
const inList = () =>
  [...document.querySelectorAll('.row-name')].map((name) => name.textContent)
const card = (name: string) => screen.queryByRole('heading', { level: 2, name })

async function start(repository: SpotRepository = createLocalRepository(localStorage, async () => [macba, southbank])) {
  render(<App repository={repository} />)
  await screen.findByText(/^\d+ spots? /)
  return repository
}
async function addSpot(name: string) {
  await click('Add spot')
  await click('punto')
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), name)
  await click('Save')
}

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
  delete document.documentElement.dataset.theme
})

test('muestra el nombre de la aplicación', async () => {
  await start()
  expect(screen.getByRole('heading', { name: 'Skate Spots' })).toBeInTheDocument()
})

test('buscar filtra a la vez lista, mapa y contador', async () => {
  await start()
  expect(onMap()).toEqual(['MACBA', 'Southbank'])
  await userEvent.type(search(), 'macba')
  expect(onMap()).toEqual(['MACBA'])
  expect(screen.getByText(/^1 spot /)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Southbank/ })).not.toBeInTheDocument()
})

test('la lista se ordena por cercanía al centro del mapa', async () => {
  await start(createLocalRepository(localStorage, async () => [southbank, macba]))
  expect(inList()).toEqual(['MACBA', 'Southbank'])
  await click('mover a Londres')
  expect(inList()).toEqual(['Southbank', 'MACBA'])
})

test('la lista se abre en móvil y se cierra tocando el mapa o con el tirador', async () => {
  await start()
  await click('View list')
  await click('tocar el mapa')
  expect(screen.getByRole('button', { name: 'Open list' })).toBeInTheDocument()
  await click('Open list')
  await click('Close list')
  expect(screen.getByRole('button', { name: 'Open list' })).toBeInTheDocument()
})

test('los ajustes se cierran al elegir uno, al pulsar fuera y con Escape', async () => {
  await start()
  const settings = () => screen.getByRole('button', { name: 'Settings' })
  for (const close of [
    () => click('Switch to dark mode'),
    () => click('tocar el mapa'),
    () => userEvent.keyboard('{Escape}'),
  ]) {
    await userEvent.click(settings())
    expect(settings()).toHaveAttribute('aria-expanded', 'true')
    await close()
    expect(settings()).toHaveAttribute('aria-expanded', 'false')
  }
})

test('se puede cambiar entre modo claro y oscuro', async () => {
  await start()
  expect(document.documentElement.dataset.theme).toBe('light')
  await click('Switch to dark mode')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
})

test('filtrar por obstáculo afecta al mapa', async () => {
  await start(createLocalRepository(localStorage, async () => [macba, { ...southbank, obstacles: ['bank'] }]))
  await click('Filters')
  await click('Bank')
  expect(onMap()).toEqual(['Southbank'])
})

test('la dirección refleja el spot abierto', async () => {
  await start()
  await click(/MACBA/)
  expect(location.search).toBe('?spot=macba')
  await click('Close details')
  expect(location.search).toBe('')
})

test('un enlace abre su spot', async () => {
  history.replaceState(null, '', '/?spot=southbank')
  await start()
  expect(card('Southbank')).toBeInTheDocument()
})

test('avisa si el enlace apunta a un spot que no existe', async () => {
  history.replaceState(null, '', '/?spot=nada')
  await start()
  expect(screen.getByRole('alert')).toHaveTextContent("Couldn't find that spot")
  await click('Dismiss notice')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(location.search).toBe('')
})

test('la ficha se abre y se cierra si el filtro excluye el spot', async () => {
  await start()
  await click(/MACBA/)
  expect(card('MACBA')).toBeInTheDocument()
  await click('Filters')
  await click('Street')
  expect(card('MACBA')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument()
  await click('Clear filters')
  expect(card('MACBA')).not.toBeInTheDocument()
})

test('añadir un spot lo muestra seleccionado y reinicia los filtros', async () => {
  const repository = await start()
  await userEvent.type(search(), 'macba')
  await addSpot('Mi bordillo')
  expect(await screen.findByRole('heading', { level: 2, name: 'Mi bordillo' })).toBeInTheDocument()
  expect(onMap()).toEqual(['MACBA', 'Southbank', 'Mi bordillo'])
  expect(search()).toHaveValue('')
  expect((await repository.list()).spots.at(-1)).toMatchObject({ name: 'Mi bordillo', lat: 41.38, lng: 2.16 })
})

test('el punto elegido se ve y se puede cambiar antes de guardar', async () => {
  const repository = await start()
  await click('Add spot')
  expect(screen.queryByText(/punto provisional/)).not.toBeInTheDocument()
  await click('punto')
  expect(screen.getByText('punto provisional 41.38,2.16')).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Mi bordillo')
  await click('otro punto')
  expect(screen.getByText('punto provisional 40.4,-3.7')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mi bordillo')
  await click('Save')
  await screen.findByRole('heading', { level: 2, name: 'Mi bordillo' })
  expect(screen.queryByText(/punto provisional/)).not.toBeInTheDocument()
  expect((await repository.list()).spots.at(-1)).toMatchObject({ lat: 40.4, lng: -3.7 })
})

test('al editar se puede mover el spot', async () => {
  const repository = await start()
  await addSpot('Mi bordillo')
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  expect(screen.getByText('punto provisional 41.38,2.16')).toBeInTheDocument()
  await click('otro punto')
  await click('Save')
  await screen.findByRole('heading', { level: 2, name: 'Mi bordillo' })
  expect((await repository.list()).spots.at(-1)).toMatchObject({ lat: 40.4, lng: -3.7 })
})

test('se puede cancelar al elegir el punto', async () => {
  await start()
  await click('Add spot')
  expect(screen.getByText('Tap the map where the spot is')).toBeInTheDocument()
  await click('Cancel')
  expect(screen.queryByText('Tap the map where the spot is')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add spot' })).toBeInTheDocument()
})

test('si no se puede guardar, el formulario conserva lo escrito', async () => {
  const repository = createLocalRepository(localStorage, async () => [macba])
  await start({ ...repository, create: async () => { throw new Error('lleno') } })
  await addSpot('Mi bordillo')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the spot")
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mi bordillo')
})

test('edita un spot propio', async () => {
  await start()
  await addSpot('Mi bordillo')
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const name = screen.getByRole('textbox', { name: 'Name' })
  expect(name).toHaveValue('Mi bordillo')
  await userEvent.clear(name)
  await userEvent.type(name, 'Otro')
  await click('Save')
  await waitFor(() => expect(onMap()).toEqual(['MACBA', 'Southbank', 'Otro']))
})

test('borra un spot propio', async () => {
  await start()
  await addSpot('Mi bordillo')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await click('Yes, delete')
  await waitFor(() => expect(onMap()).toEqual(['MACBA', 'Southbank']))
  expect(card('Mi bordillo')).not.toBeInTheDocument()
})

test('avisa si no se puede borrar', async () => {
  await start({
    ...createLocalRepository(localStorage, async () => [macba]),
    list: async () => ({ spots: [mine] }),
    remove: async () => { throw new Error('bloqueado') },
  })
  await click(/Mi bordillo/)
  await click('Delete')
  await click('Yes, delete')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't delete the spot")
  expect(card('Mi bordillo')).toBeInTheDocument()
})

test('muestra los avisos del almacenamiento', async () => {
  localStorage.setItem('skate-spots:user:v1', '{roto')
  await start()
  expect(screen.getByRole('alert')).toHaveTextContent('damaged')
  await click('Dismiss notice')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('avisa si no hay ubicación', async () => {
  await start()
  await click('fallo ubicación')
  expect(screen.getByRole('alert')).toHaveTextContent("Couldn't get your location")
})

const toMaps = () => screen.getByRole('link', { name: /Open in Google Maps/ })
const numbers = () => [...document.querySelectorAll('.row-stop')].map((stop) => stop.textContent)
const spotAt = (index: number) => ({ ...macba, id: `s${index}`, name: `Spot ${index}`, lng: 2 + index / 100 })
const startWith = (count: number) =>
  start(createLocalRepository(localStorage, async () => Array.from({ length: count }, (_, index) => spotAt(index + 1))))

test('elige varios spots y abre una ruta por todos, en el orden más corto', async () => {
  await startWith(3)
  await click('Plan route')
  expect(screen.getByRole('button', { name: 'Open in Google Maps' })).toBeDisabled()
  for (const name of [/Spot 1 /, /Spot 3 /, /Spot 2 /]) await click(name)
  expect(card('Spot 1')).not.toBeInTheDocument()
  expect(toMaps()).toHaveTextContent('(3)')
  const { searchParams } = new URL(toMaps().getAttribute('href')!)
  expect([searchParams.get('origin'), searchParams.get('waypoints'), searchParams.get('destination')]).toEqual(
    [1, 2, 3].map((index) => `${macba.lat},${spotAt(index).lng}`),
  )
  expect(screen.getByText(/Starts at Spot 1/)).toBeInTheDocument()
  await click(/Spot 2 /)
  expect(toMaps()).toHaveTextContent('(2)')
  expect(numbers()).toHaveLength(2)
  await click('Cancel')
  expect(numbers()).toEqual([])
  await click(/Spot 1 /)
  expect(card('Spot 1')).toBeInTheDocument()
})

test('con la ubicación, la ruta empieza donde está la persona', async () => {
  await startWith(3)
  await click('estoy al este')
  await click('Plan route')
  for (const name of [/Spot 1 /, /Spot 3 /]) await click(name)
  const { searchParams } = new URL(toMaps().getAttribute('href')!)
  expect(searchParams.has('origin')).toBe(false)
  expect(searchParams.get('destination')).toBe(`${macba.lat},${spotAt(1).lng}`)
  expect(screen.queryByText(/Starts at/)).not.toBeInTheDocument()
})

test('no deja pasar del máximo de spots', async () => {
  await startWith(11)
  await click('Plan route')
  for (let index = 1; index <= 11; index++) await click(new RegExp(`Spot ${index} `))
  expect(screen.getByRole('alert')).toHaveTextContent('You can choose up to 10 spots.')
  expect(toMaps()).toHaveTextContent('(10)')
})

const thisYear = new Date().getFullYear()
const videos = [
  { id: 'ibQwMm2fy6c', title: 'Duplex', channel: 'Thrasher', published: `${thisYear}-03-21T17:00:19+00:00`, summary: 'From the streets to the sea.', views: 90309 },
  { id: 'XLzTsJepLb0', title: `Mark Suciu's "Labyrinth" Part`, channel: 'The Berrics', published: '2024-12-04T17:04:57+00:00', summary: '' },
]
async function startWithVideos(load: () => Promise<typeof videos>) {
  render(<App repository={createLocalRepository(localStorage, async () => [macba])} videos={load} />)
  await screen.findByText(/^\d+ spots? /)
}

test('enseña los últimos vídeos, cada uno con un enlace a YouTube', async () => {
  await startWithVideos(async () => videos)
  await click('Videos')
  expect(screen.getByRole('heading', { name: 'Videos' })).toBeInTheDocument()
  const links = await screen.findAllByRole('link', { name: /Duplex|Labyrinth/ })
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    'https://www.youtube.com/watch?v=ibQwMm2fy6c',
    'https://www.youtube.com/watch?v=XLzTsJepLb0',
  ])
  expect(links[0]).toHaveAttribute('target', '_blank')
  expect(links[0]).toHaveAccessibleName('Duplex')
  expect(links[0]).toHaveAccessibleDescription('Thrasher Mar 21 90K views From the streets to the sea.')
  expect(links[1]).toHaveAccessibleDescription('The Berrics Dec 4, 2024')
  expect(links[0].querySelector('img')).toHaveAttribute('src', '/api/videos/ibQwMm2fy6c/thumbnail.jpg')
  expect(screen.getByRole('button', { name: 'Videos' })).toHaveAttribute('aria-current', 'page')
  await click('Map')
  expect(screen.queryByRole('heading', { name: 'Videos' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Map' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('button', { name: 'Plan route' })).toBeInTheDocument()
})

test('los vídeos de esta semana dicen hace cuánto salieron', async () => {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString()
  await startWithVideos(async () => [{ id: 'k1obnAAAAAA', title: 'Fresh', channel: 'Jenkem', published: yesterday, summary: '' }])
  await click('Videos')
  expect(await screen.findByRole('link', { name: 'Fresh' })).toHaveAccessibleDescription('Jenkem yesterday')
})

test('al volver de los vídeos, el mapa sigue como estaba', async () => {
  await startWithVideos(async () => [])
  await click('Plan route')
  await click(/MACBA/)
  await click('Videos')
  expect(await screen.findByText('There are no videos right now.')).toBeInTheDocument()
  await click('Map')
  expect(screen.getByRole('link', { name: /Open in Google Maps \(1\)/ })).toBeInTheDocument()
})

test('si no llegan los vídeos, se puede volver a intentar', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const load = vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(videos)
  await startWithVideos(load)
  await click('Videos')
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the videos.")
  await click('Try again')
  expect(await screen.findByRole('link', { name: /Duplex/ })).toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  warn.mockRestore()
})

test('al filtrar, las paradas elegidas siguen en el mapa y en la ruta', async () => {
  await startWith(3)
  await click('Plan route')
  await click(/Spot 1 /)
  await userEvent.type(search(), 'Spot 2')
  expect(inList()).toEqual(['Spot 2'])
  expect(onMap()).toEqual(['Spot 2', 'Spot 1'])
  expect(toMaps()).toHaveTextContent('(1)')
})
