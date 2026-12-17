import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { SpotDraft } from '../spots/types'
import SpotForm from './SpotForm'

const initial: SpotDraft = {
  name: '', city: '', country: '', lat: 41.38, lng: 2.16, type: 'street', status: 'active', description: '', obstacles: [],
}
const position = { lat: 40.4, lng: -3.7 }
function setup(onSubmit = vi.fn<(draft: SpotDraft) => Promise<void>>(async () => {})) {
  const onCancel = vi.fn()
  render(
    <SpotForm initial={initial} position={position} title="Add spot" onSubmit={onSubmit} onCancel={onCancel} />,
  )
  return { onSubmit, onCancel }
}
const name = () => screen.getByRole('textbox', { name: 'Name' })
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))

test('exige un nombre', async () => {
  const { onSubmit } = setup()
  await save()
  expect(screen.getByText('Give the spot a name')).toBeInTheDocument()
  expect(name()).toBeInvalid()
  expect(onSubmit).not.toHaveBeenCalled()
})
test('envía el borrador completo', async () => {
  const { onSubmit } = setup()
  await userEvent.type(name(), ' Bordillo ')
  await userEvent.type(screen.getByRole('textbox', { name: 'City' }), 'Madrid')
  await userEvent.type(screen.getByRole('textbox', { name: 'Country' }), 'Spain')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'bowl')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'modified')
  await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), 'Liso')
  for (const name of ['Rail', 'Ledge', 'Bowl', 'Bowl']) await userEvent.click(screen.getByRole('checkbox', { name }))
  await save()
  expect(onSubmit).toHaveBeenCalledWith({
    ...initial, ...position, name: 'Bordillo', city: 'Madrid', country: 'Spain', type: 'bowl', status: 'modified', description: 'Liso', obstacles: ['ledge', 'rail'],
  })
})
test('explica cómo mover el punto', () => {
  setup()
  expect(screen.getByText('Tap the map or drag the marker to move the spot.')).toBeInTheDocument()
})
test('avisa de que el spot solo se guarda en este navegador', () => {
  setup()
  expect(screen.getByText(/only saved in this browser/)).toBeInTheDocument()
})
test('avisa de los textos demasiado largos antes de enviar', async () => {
  const { onSubmit } = setup()
  await userEvent.type(name(), 'Bordillo')
  const city = screen.getByRole('textbox', { name: 'City' })
  await userEvent.click(city)
  await userEvent.paste('a'.repeat(101))
  await save()
  expect(screen.getByText('City: Use 100 characters or fewer')).toBeInTheDocument()
  expect(city).toBeInvalid()
  expect(onSubmit).not.toHaveBeenCalled()
})
test('si falla el guardado, avisa y conserva lo escrito', async () => {
  setup(vi.fn(async () => { throw new Error('lleno') }))
  await userEvent.type(name(), 'Bordillo')
  await save()
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the spot")
  expect(name()).toHaveValue('Bordillo')
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
})
test('no permite guardar dos veces a la vez', async () => {
  setup(vi.fn(() => new Promise<void>(() => {})))
  await userEvent.type(name(), 'Bordillo')
  await save()
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
})
test('se cancela', async () => {
  const { onCancel, onSubmit } = setup()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onSubmit).not.toHaveBeenCalled()
})
