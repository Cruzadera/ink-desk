import { MAX_BYTES, type ImageKind, type Variant } from '../../shared/images'
import { checkFile, fitWithin, UploadError, type PreparedImage } from './upload'

const COPIES = {
  view: { maxSide: 2048, quality: 0.85 },
  thumbnail: { maxSide: 320, quality: 0.75 },
}

const CANNOT_READ =
  'Este dispositivo no puede leer la imagen. Si es HEIC, expórtala como JPEG y súbela de nuevo.'

async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new UploadError(CANNOT_READ)
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Drawing an <img> applies its EXIF orientation, so the copies are upright.
async function jpegCopy(source: HTMLImageElement, variant: Exclude<Variant, 'original'>) {
  const { maxSide, quality } = COPIES[variant]
  const size = fitWithin({ width: source.naturalWidth, height: source.naturalHeight }, maxSide)
  const canvas = Object.assign(document.createElement('canvas'), size)
  const context = canvas.getContext('2d')
  if (!context) throw new UploadError(CANNOT_READ)
  // JPEG has no transparency.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size.width, size.height)
  context.drawImage(source, 0, 0, size.width, size.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
  if (!blob || blob.size > MAX_BYTES[variant]) throw new UploadError(CANNOT_READ)
  return blob
}

/** Checks the file and makes its light copies on the device; the original is not touched. */
export async function prepareImage(
  file: File,
  kind: ImageKind,
  projectId?: string,
  appointmentId?: string,
): Promise<PreparedImage> {
  const format = await checkFile(file)
  const source = await decode(file)
  return {
    id: crypto.randomUUID(),
    kind,
    format,
    projectId,
    appointmentId,
    files: {
      original: file,
      view: await jpegCopy(source, 'view'),
      thumbnail: await jpegCopy(source, 'thumbnail'),
    },
  }
}
