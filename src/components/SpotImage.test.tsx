import { fireEvent, render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { OBSTACLE_LABELS } from '../spots/types'
import type { Obstacle } from '../spots/types'
import { macba } from '../test-spots'
import SpotImage from './SpotImage'

const draw = (change: object = {}) => render(<SpotImage spot={{ ...macba, ...change }} />).container.innerHTML

test('cada spot tiene siempre la misma imagen', () => expect(draw()).toBe(draw()))
test('dibuja los obstáculos del spot: con otros, la imagen cambia', () => {
  const images = (Object.keys(OBSTACLE_LABELS) as Obstacle[]).map((obstacle) => draw({ obstacles: [obstacle] }))
  expect(new Set([...images, draw({ obstacles: [] })]).size).toBe(images.length + 1)
})
test('los lectores de pantalla la ignoran: no dice nada que no diga el texto', () => {
  const { container } = render(<SpotImage spot={macba} />)
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('con fotos enseña la primera, y vuelve al dibujo si no se puede cargar', () => {
  const [first, second] = ['a', 'b'].map((d) => `${d.repeat(8)}-aaaa-4aaa-8aaa-${d.repeat(12)}`)
  const { container } = render(<SpotImage spot={{ ...macba, photos: [first, second] }} />)
  const image = container.querySelector('img')!
  expect(image).toHaveAttribute('src', `/api/photos/${first}/small.jpg`)
  fireEvent.error(image)
  expect(container.querySelector('svg')).toBeInTheDocument()
})
