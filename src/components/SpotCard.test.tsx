import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { macba, mine } from '../test-spots'
import type { Spot } from '../spots/types'
import SpotCard from './SpotCard'

function setup(spot: Spot) {
  const props = { spot, onClose: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() }
  render(<SpotCard {...props} />)
  return props
}

test('muestra los datos del spot', () => {
  setup(macba)
  expect(screen.getByRole('heading', { name: 'MACBA' })).toBeInTheDocument()
  for (const text of ['Barcelona, España', 'Plaza', 'Modificado', 'Suelo liso.'])
    expect(screen.getByText(text)).toBeInTheDocument()
})
test('un spot fijo no se puede editar ni borrar', () => {
  setup(macba)
  expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Cerrar ficha'])
})
test('un spot propio se edita', async () => {
  const props = setup(mine)
  await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
  expect(props.onEdit).toHaveBeenCalledOnce()
})
test('borrar pide confirmación', async () => {
  const props = setup(mine)
  await userEvent.click(screen.getByRole('button', { name: 'Borrar' }))
  expect(screen.getByText('¿Borrar este spot?')).toBeInTheDocument()
  expect(props.onDelete).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Sí, borrar' }))
  expect(props.onDelete).toHaveBeenCalledOnce()
})
test('se puede cancelar el borrado', async () => {
  const props = setup(mine)
  await userEvent.click(screen.getByRole('button', { name: 'Borrar' }))
  await userEvent.click(screen.getByRole('button', { name: 'No, conservar' }))
  expect(screen.queryByText('¿Borrar este spot?')).not.toBeInTheDocument()
  expect(props.onDelete).not.toHaveBeenCalled()
})
test('se cierra', async () => {
  const props = setup(macba)
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar ficha' }))
  expect(props.onClose).toHaveBeenCalledOnce()
})
