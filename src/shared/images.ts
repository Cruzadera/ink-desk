export const IMAGE_KINDS = ['reference', 'sketch'] as const
export type ImageKind = (typeof IMAGE_KINDS)[number]

export const IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const
export type ImageFormat = (typeof IMAGE_FORMATS)[number]

/** Stored files of one image: the untouched original and two JPEG copies made on the device. */
export const VARIANTS = ['original', 'view', 'thumbnail'] as const
export type Variant = (typeof VARIANTS)[number]

/** Where each stored file of an image lives. */
export const fileKey = (id: string, variant: Variant) => `images/${id}/${variant}`

const MB = 1_000_000

export const MAX_BYTES: Record<Variant, number> = {
  original: 20 * MB,
  view: 2 * MB,
  thumbnail: 200_000,
}
/** Below the 10 GB of the free storage plan, so uploads stop before anything is billed. */
export const MAX_TOTAL_BYTES = 8000 * MB

export type Sizes = Record<Variant, number>

export interface NewImage {
  /** Chosen by the device, so a retried upload reuses the same image. */
  id: string
  kind: ImageKind
  format: ImageFormat
  sizes: Sizes
  /** The tattoo project it is attached to. */
  projectId?: string
  /** The session of that tattoo it is a progress photo of. */
  appointmentId?: string
}

export interface StoredImage {
  id: string
  kind: ImageKind
  format: ImageFormat
  createdAt: string
  /** Set on the progress photos of a session. */
  appointmentId: string | null
}

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end))

const HEIF_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1']

/** Reads the format from the first bytes: file names and declared types are not trusted. */
export function detectFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp'
  if (ascii(bytes, 4, 8) === 'ftyp' && HEIF_BRANDS.includes(ascii(bytes, 8, 12))) {
    return 'image/heic'
  }
  return null
}
