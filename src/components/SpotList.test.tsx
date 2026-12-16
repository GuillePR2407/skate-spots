import { render, screen } from '@testing-library/react'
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
test('marca el filtro activo y avisa al cambiarlo', async () => {
  const props = setup({ filters: { ...NO_FILTERS, type: 'plaza' } })
  expect(screen.getByRole('button', { name: 'Plaza' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'DIY' }))
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, type: 'diy' })
})
test('avisa de lo que se escribe', async () => {
  const props = setup()
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search spot or city' }), 'm')
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, query: 'm' })
})
test('filtra por obstáculo', async () => {
  const props = setup()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Obstacle' }), 'Manual pad')
  expect(props.onFiltersChange).toHaveBeenCalledWith({ ...NO_FILTERS, obstacle: 'manual-pad' })
})
test('muestra la distancia al centro del mapa', () => {
  setup({ spots: [{ ...macba, lat: 41.39 }] })
  expect(screen.getByRole('button', { name: /MACBA/ })).toHaveTextContent('1.1 km')
  expect(screen.getByText(/from map center/)).toBeInTheDocument()
})
