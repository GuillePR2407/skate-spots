import type { Spot } from './spots/types'

export const macba: Spot = {
  id: 'macba', name: 'MACBA', city: 'Barcelona', country: 'España', lat: 41.38, lng: 2.16,
  type: 'plaza', status: 'modificado', description: 'Suelo liso.', source: 'curated',
}
export const mine: Spot = {
  ...macba, id: 'mine', name: 'Mi bordillo', city: '', country: '', type: 'street', source: 'user',
}
