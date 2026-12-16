import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { SpotDraft } from '../spots/types'
import SpotForm from './SpotForm'

const initial: SpotDraft = {
  name: '', city: '', country: '', lat: 41.38, lng: 2.16, type: 'street', status: 'activo', description: '',
}
const position = { lat: 40.4, lng: -3.7 }
function setup(onSubmit = vi.fn<(draft: SpotDraft) => Promise<void>>(async () => {})) {
  const onCancel = vi.fn()
  render(
    <SpotForm initial={initial} position={position} title="Añadir spot" onSubmit={onSubmit} onCancel={onCancel} />,
  )
  return { onSubmit, onCancel }
}
const name = () => screen.getByRole('textbox', { name: 'Nombre' })
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

test('exige un nombre', async () => {
  const { onSubmit } = setup()
  await save()
  expect(screen.getByText('Ponle un nombre al spot')).toBeInTheDocument()
  expect(name()).toBeInvalid()
  expect(onSubmit).not.toHaveBeenCalled()
})
test('envía el borrador completo', async () => {
  const { onSubmit } = setup()
  await userEvent.type(name(), ' Bordillo ')
  await userEvent.type(screen.getByRole('textbox', { name: 'Ciudad' }), 'Madrid')
  await userEvent.type(screen.getByRole('textbox', { name: 'País' }), 'España')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tipo' }), 'bowl')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Estado' }), 'modificado')
  await userEvent.type(screen.getByRole('textbox', { name: 'Descripción' }), 'Liso')
  await save()
  expect(onSubmit).toHaveBeenCalledWith({
    ...initial, ...position, name: 'Bordillo', city: 'Madrid', country: 'España', type: 'bowl', status: 'modificado', description: 'Liso',
  })
})
test('explica cómo mover el punto', () => {
  setup()
  expect(screen.getByText('Pulsa en el mapa o arrastra el marcador para mover el spot.')).toBeInTheDocument()
})
test('si falla el guardado, avisa y conserva lo escrito', async () => {
  setup(vi.fn(async () => { throw new Error('lleno') }))
  await userEvent.type(name(), 'Bordillo')
  await save()
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar el spot')
  expect(name()).toHaveValue('Bordillo')
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
})
test('no permite guardar dos veces a la vez', async () => {
  setup(vi.fn(() => new Promise<void>(() => {})))
  await userEvent.type(name(), 'Bordillo')
  await save()
  expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled()
})
test('se cancela', async () => {
  const { onCancel, onSubmit } = setup()
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onSubmit).not.toHaveBeenCalled()
})
