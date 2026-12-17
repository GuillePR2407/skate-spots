import type { Photo } from './spots/photos'
import { UserError } from './userError'

// Solo para el navegador: una aplicación móvil reduciría las fotos con sus propias herramientas.

const LARGE = 1600
const SMALL = 400

function draw(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('El navegador no permite dibujar la foto')
  context.imageSmoothingQuality = 'high'
  paint(context)
  return canvas
}

// JPEG y no WebP: Safari no sabe crear archivos WebP.
const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se ha podido reducir la foto'))), 'image/jpeg', 0.8),
  )

/**
 * Reduce la foto antes de subirla: una para la ficha y otra cuadrada para la lista y el mapa. Al volver a
 * dibujarla se pierden los datos de la cámara, también el lugar y la hora.
 */
export async function shrinkPhoto(file: Blob): Promise<Photo> {
  const image = await createImageBitmap(file).catch(() => {
    throw new UserError("This photo can't be opened. Try a JPEG or PNG.")
  })
  const { width, height } = image
  const scale = Math.min(1, LARGE / Math.max(width, height))
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
  const large = draw(w, h, (context) => context.drawImage(image, 0, 0, w, h))
  image.close()
  const side = Math.min(w, h)
  const small = draw(SMALL, SMALL, (context) =>
    context.drawImage(large, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SMALL, SMALL),
  )
  return { large: await toJpeg(large), small: await toJpeg(small) }
}
