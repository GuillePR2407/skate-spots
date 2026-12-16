import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { macba, mine } from '../test-spots'
import SpotList from './SpotList'

function setup(overrides: Partial<Parameters<typeof SpotList>[0]> = {}) {
  const props = {
    spots: [macba, mine], query: '', type: 'all' as const, selectedId: null,
    onQueryChange: vi.fn(), onTypeChange: vi.fn(), onSelect: vi.fn(), ...overrides,
  }
  render(<SpotList {...props} />)
  return props
}

test('cuenta los spots en plural y singular', () => {
  setup()
  expect(screen.getByText('2 spots')).toBeInTheDocument()
})
test('usa el singular con uno', () => {
  setup({ spots: [macba] })
  expect(screen.getByText('1 spot')).toBeInTheDocument()
})
test('explica que no hay resultados', () => {
  setup({ spots: [] })
  expect(screen.getByText('No hay spots con esa búsqueda')).toBeInTheDocument()
})
test('avisa del spot elegido', async () => {
  const props = setup()
  await userEvent.click(screen.getByRole('button', { name: /MACBA/ }))
  expect(props.onSelect).toHaveBeenCalledWith('macba')
})
test('marca el filtro activo y avisa al cambiarlo', async () => {
  const props = setup({ type: 'plaza' })
  expect(screen.getByRole('button', { name: 'Plaza' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'DIY' }))
  expect(props.onTypeChange).toHaveBeenCalledWith('diy')
})
test('avisa de lo que se escribe', async () => {
  const props = setup()
  await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar spot o ciudad' }), 'm')
  expect(props.onQueryChange).toHaveBeenCalledWith('m')
})
