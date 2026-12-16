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

export type SpotType = keyof typeof TYPE_LABELS
export type SpotStatus = keyof typeof STATUS_LABELS
export type TypeFilter = SpotType | 'all'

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
}

export interface Spot extends SpotDraft {
  id: string
  source: 'curated' | 'user'
  createdAt?: string
}
