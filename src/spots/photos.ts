/** `large` es para la ficha; `small`, cuadrada, para la lista y el mapa. */
export const PHOTO_SIZES = ['large', 'small'] as const
export type PhotoSize = (typeof PHOTO_SIZES)[number]

/** Una foto lista para subir: JPEG ya reducidos. */
export type Photo = Record<PhotoSize, Blob>

/** Fotos por spot. */
export const MAX_PHOTOS = 6

/** Máximo de bytes que admite el servidor. */
export const PHOTO_LIMITS: Record<PhotoSize, number> = { large: 1_800_000, small: 200_000 }

export const photoUrl = (id: string, size: PhotoSize) => `/api/photos/${id}/${size}.jpg`
