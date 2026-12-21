import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { macba, mine } from '../test-spots'
import { NO_FILTERS } from '../spots/types'
import SpotList from './SpotList'

function setup(overrides: Partial<Parameters<typeof SpotList>[0]> = {}) {
  const props = {
    spots: [macba, mine], filters: NO_FILTERS, center: { lat: 41.38, lng: 2.16 }, selectedId: null,
    onFiltersChange: vi.fn(), onSelect: vi.fn(), ...overrides,
  }
  render(<SpotList {...props} />)
  return props
}

test('cuenta los spots en plural y singular', () => {
  setup()
  expect(screen.getByText(/^2 spots/)).toBeInTheDocument()
})
test('usa el singular con uno', () => {
  setup({ spots: [macba] })
  expect(screen.getByText(/^1 spot /)).toBeInTheDocument()
})
test('explica que no hay resultados', () => {
  setup({ spots: [] })
  expect(screen.getByText('No spots match your search')).toBeInTheDocument()
})
test('avisa del spot elegido', async () => {
  const props = setup()
  await userEvent.click(screen.getByRole('button', { name: /MACBA/ }))
  expect(props.onSelect).toHaveBeenCalledWith('macba')
})
const filter = (group: string, name: string) =>
  within(screen.getByRole('group', { name: group })).getByRole('button', { name })
const openFilters = () => userEvent.click(screen.getByRole('button', { name: /^Filters/ }))

test('los filtros se abren y se cierran con su botón, que cuenta los marcados', async () => {
  setup({ filters: { ...NO_FILTERS, types: ['plaza'], obstacles: ['rail'] } })
  expect(screen.queryByRole('group', { name: 'Type' })).not.toBeInTheDocument()
  const button = screen.getByRole('button', { name: 'Filters (2)' })
  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  expect(filter('Type', 'Plaza')).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(button)
  expect(screen.queryByRole('group', { name: 'Type' })).not.toBeInTheDocument()
})

test('se pueden marcar varios tipos y quitarlos', async () => {
  const props = setup({ filters: { ...NO_FILTERS, types: ['plaza'] } })
  await openFilters()
  expect(filter('Type', 'Plaza')).toHaveAttribute('aria-pressed', 'true')
  expect(filter('Type', 'DIY')).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(filter('Type', 'DIY'))
  expect(props.onFiltersChange).toHaveBeenLastCalledWith({ ...NO_FILTERS, types: ['plaza', 'diy'] })
  await userEvent.click(filter('Type', 'Plaza'))
  expect(props.onFiltersChange).toHaveBeenLastCalledWith(NO_FILTERS)
})
test('quitar los filtros conserva lo buscado', async () => {
  const props = setup({ filters: { query: 'm', types: ['plaza'], obstacles: ['rail'] } })
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, query: 'm' })
})
test('sin filtros no hay nada que quitar', () => {
  setup({ filters: { ...NO_FILTERS, query: 'm' } })
  expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
})
test('avisa de lo que se escribe', async () => {
  const props = setup()
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search spot or city' }), 'm')
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, query: 'm' })
})
test('se pueden marcar varios obstáculos', async () => {
  const props = setup({ filters: { ...NO_FILTERS, obstacles: ['rail'] } })
  await openFilters()
  await userEvent.click(filter('Obstacles', 'Manual pad'))
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, obstacles: ['rail', 'manual-pad'] })
})
test('muestra la distancia al centro del mapa', () => {
  setup({ spots: [{ ...macba, lat: 41.39 }] })
  expect(screen.getByRole('button', { name: /MACBA/ })).toHaveTextContent('1.1 km')
  expect(screen.getByText(/from map center/)).toBeInTheDocument()
})
