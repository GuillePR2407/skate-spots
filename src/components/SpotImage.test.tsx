import { render } from '@testing-library/react'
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
