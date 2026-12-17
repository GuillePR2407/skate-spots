import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MapContainer } from 'react-leaflet'
import { beforeEach, expect, test, vi } from 'vitest'
import UserLocation from './UserLocation'

const geolocation = { watchPosition: vi.fn(), clearWatch: vi.fn() }
let found: PositionCallback
let failed: PositionErrorCallback

beforeEach(() => {
  vi.clearAllMocks()
  geolocation.watchPosition.mockImplementation((onFound: PositionCallback, onFailed: PositionErrorCallback) => {
    found = onFound
    failed = onFailed
    return 7
  })
  Object.defineProperty(navigator, 'geolocation', { value: geolocation, configurable: true })
})

const moveTo = (latitude: number, longitude = 2.17) =>
  act(() => found({ coords: { latitude, longitude, accuracy: 30 }, timestamp: 0 } as GeolocationPosition))
const fail = (code: number) => act(() => failed({ code, message: 'falla' } as GeolocationPositionError))
async function press() {
  // Leaflet convierte dos pulsaciones en menos de 200 ms en un doble toque, y la segunda no llega al botón.
  await new Promise((resolve) => setTimeout(resolve, 250))
  await userEvent.click(screen.getByRole('button', { name: /Locat/ }))
}

function setup() {
  const [onShow, onMove, onError] = [vi.fn(), vi.fn(), vi.fn()]
  const view = render(
    <MapContainer center={[41.38, 2.17]} zoom={13}>
      <UserLocation onShow={onShow} onMove={onMove} onError={onError} />
    </MapContainer>,
  )
  return { ...view, onShow, onMove, onError, dots: () => view.container.querySelectorAll('.me').length }
}

test('no pide la ubicación hasta que se pulsa', async () => {
  const { dots } = setup()
  expect(geolocation.watchPosition).not.toHaveBeenCalled()
  await press()
  expect(geolocation.watchPosition).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Locating…' })).toBeInTheDocument()
  expect(dots()).toBe(0)
})

test('lleva el mapa a la primera posición; después solo se mueve el punto', async () => {
  const { onShow, dots } = setup()
  await press()
  moveTo(41.4)
  expect(screen.getByRole('button', { name: 'Locate me' })).toBeInTheDocument()
  expect(dots()).toBe(1)
  moveTo(41.5)
  expect(dots()).toBe(1)
  expect(onShow).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lat: 41.4 }), expect.any(Number))
  await press()
  expect(onShow).toHaveBeenLastCalledWith(expect.objectContaining({ lat: 41.5 }), expect.any(Number))
  expect(geolocation.watchPosition).toHaveBeenCalledOnce()
})

test('avisa si no la encuentra, y se puede volver a pulsar', async () => {
  const { onError, dots } = setup()
  await press()
  fail(1)
  expect(onError).toHaveBeenCalledOnce()
  expect(geolocation.clearWatch).toHaveBeenCalledWith(7)
  await press()
  expect(geolocation.watchPosition).toHaveBeenCalledTimes(2)
  moveTo(41.4)
  expect(dots()).toBe(1)
})

test('perder la señal un momento no quita el punto ni avisa; retirar el permiso sí', async () => {
  const { onError, onMove, dots } = setup()
  await press()
  moveTo(41.4)
  expect(onMove).toHaveBeenLastCalledWith({ lat: 41.4, lng: 2.17 })
  fail(3)
  expect(dots()).toBe(1)
  expect(onError).not.toHaveBeenCalled()
  fail(1)
  expect(dots()).toBe(0)
  expect(onMove).toHaveBeenLastCalledWith(null)
  expect(onError).toHaveBeenCalledOnce()
})

test('deja de mirar la ubicación al cerrar el mapa', async () => {
  const { unmount } = setup()
  await press()
  moveTo(41.4)
  unmount()
  expect(geolocation.clearWatch).toHaveBeenCalledWith(7)
})
