export const TYPE_LABELS = {
  plaza: 'Plaza',
  street: 'Street',
  skatepark: 'Skatepark',
  bowl: 'Bowl',
  diy: 'DIY',
} as const

export const STATUS_LABELS = {
  activo: 'Activo',
  modificado: 'Modificado',
  desaparecido: 'Desaparecido',
} as const

export type SpotType = keyof typeof TYPE_LABELS
export type SpotStatus = keyof typeof STATUS_LABELS
export type TypeFilter = SpotType | 'all'

export interface SpotDraft {
  name: string
  city: string
  country: string
  lat: number
  lng: number
  type: SpotType
  status: SpotStatus
  description: string
}

export interface Spot extends SpotDraft {
  id: string
  source: 'curated' | 'user'
  createdAt?: string
}
