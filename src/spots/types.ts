export const TYPE_LABELS = {
  plaza: 'Plaza',
  street: 'Street',
  skatepark: 'Skatepark',
  bowl: 'Bowl',
  diy: 'DIY',
} as const

export const STATUS_LABELS = {
  active: 'Active',
  modified: 'Modified',
  gone: 'Gone',
} as const

export const OBSTACLE_LABELS = {
  ledge: 'Ledge',
  stairs: 'Stairs',
  rail: 'Rail',
  hubba: 'Hubba',
  bank: 'Bank',
  'manual-pad': 'Manual pad',
  gap: 'Gap',
  ramp: 'Ramp',
  bowl: 'Bowl',
} as const

export type SpotType = keyof typeof TYPE_LABELS
export type SpotStatus = keyof typeof STATUS_LABELS
export type Obstacle = keyof typeof OBSTACLE_LABELS

export interface SpotFilters {
  query: string
  type: SpotType | 'all'
  obstacle: Obstacle | 'all'
}

export const NO_FILTERS: SpotFilters = { query: '', type: 'all', obstacle: 'all' }

/** Máximo de caracteres que admite el servidor. */
export const TEXT_LIMITS = { name: 100, city: 100, country: 100, description: 2000 } as const

export interface Coordinates {
  lat: number
  lng: number
}

export interface SpotDraft extends Coordinates {
  name: string
  city: string
  country: string
  type: SpotType
  status: SpotStatus
  description: string
  obstacles: Obstacle[]
}

export interface Spot extends SpotDraft {
  id: string
  source: 'curated' | 'user'
  /** Está en la cuenta y no en este navegador. Solo existe en pantalla: nunca se guarda. */
  inAccount?: true
  createdAt?: string
}
