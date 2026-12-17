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
  /** Vale cualquiera de los elegidos. Vacío, todos. */
  types: SpotType[]
  /** El spot tiene que tenerlos todos. */
  obstacles: Obstacle[]
}

export const NO_FILTERS: SpotFilters = { query: '', types: [], obstacles: [] }

/** Máximo de caracteres que admite el servidor. */
export const TEXT_LIMITS = { name: 100, city: 100, country: 100, description: 2000 } as const

export const REJECTION_REASONS = {
  duplicate: 'Already on the map',
  'private-property': 'Private property',
  unsafe: 'Safety risk',
  'not-enough-detail': 'Not enough detail',
  'diy-crew': "Needs the DIY crew's OK",
  other: 'Other',
} as const

export type RejectionReason = keyof typeof REJECTION_REASONS

/** Máximo de caracteres de la nota que acompaña al motivo. */
export const MAX_NOTE = 500

/** En qué ha quedado la propuesta de publicar un spot privado. */
export type Proposal =
  | { state: 'pending' }
  | { state: 'approved'; publicId: string }
  | { state: 'rejected'; reason: RejectionReason; note?: string }

/** Por qué se rechaza una propuesta o se retira un spot. */
export interface Rejection {
  reason: RejectionReason
  note: string
}

export interface PendingProposal {
  id: string
  createdAt: string
  spot: Spot
}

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
  /** Identificadores de sus fotos, de la más antigua a la más nueva. La primera es la portada. */
  photos?: string[]
  /** Está en la cuenta y no en este navegador. Solo existe en pantalla: nunca se guarda. */
  inAccount?: true
  createdAt?: string
  /** Solo en spots de la cuenta que se han propuesto para el mapa público. */
  proposal?: Proposal
}
