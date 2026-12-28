import {
  detectFormat,
  MAX_BYTES,
  VARIANTS,
  type ImageFormat,
  type ImageKind,
  type Variant,
} from '../../shared/images'

export interface PreparedImage {
  id: string
  kind: ImageKind
  format: ImageFormat
  /** The tattoo project it is attached to. */
  projectId?: string
  /** The session it is a progress photo of. */
  appointmentId?: string
  files: Record<Variant, Blob>
}

/** A failure with a message the user can read. */
export class UploadError extends Error {}

const TOO_LARGE = 'El archivo supera el máximo de 20 MB.'
const BAD_FORMAT = 'Formato no admitido. Usa JPEG, PNG, WebP o HEIC.'
export const FAILED = 'No se ha podido subir la imagen. Inténtalo de nuevo.'

const MESSAGES: Record<string, string> = {
  file_too_large: TOO_LARGE,
  quota_exceeded: 'No queda espacio: se ha alcanzado el máximo de 8 GB.',
  unsupported_format: BAD_FORMAT,
}

export async function checkFile(file: File): Promise<ImageFormat> {
  if (file.size > MAX_BYTES.original) throw new UploadError(TOO_LARGE)
  const format = detectFormat(new Uint8Array(await file.slice(0, 12).arrayBuffer()))
  if (!format) throw new UploadError(BAD_FORMAT)
  return format
}

export function fitWithin(size: { width: number; height: number }, max: number) {
  const scale = Math.min(1, max / Math.max(size.width, size.height))
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) }
}

/** Every step can be repeated, so retrying is calling this again with the same image. */
export async function uploadImage(image: PreparedImage, send: typeof fetch = fetch) {
  async function step(method: string, path: string, body?: BodyInit, allowStored = false) {
    let response: Response
    try {
      response = await send(`/api/images${path}`, {
        method,
        body,
        redirect: 'manual',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...(typeof body === 'string' && { 'Content-Type': 'application/json' }),
        },
      })
    } catch {
      throw new UploadError(FAILED)
    }
    if (response.ok || (allowStored && response.status === 409)) return
    // Access answers an expired session with a redirect to its login page.
    if (response.type === 'opaqueredirect' || response.status === 401) {
      throw new UploadError('La sesión ha caducado. Inicia sesión y vuelve a elegir la imagen.')
    }
    const answer = (await response.json().catch(() => null)) as { error?: string } | null
    throw new UploadError(MESSAGES[answer?.error ?? ''] ?? FAILED)
  }

  const { id, kind, format, projectId, appointmentId, files } = image
  const sizes = Object.fromEntries(VARIANTS.map((variant) => [variant, files[variant].size]))
  await step('POST', '', JSON.stringify({ id, kind, format, projectId, appointmentId, sizes }))
  // 409 here means an earlier attempt already finished, and only its answer was lost.
  for (const variant of VARIANTS) await step('PUT', `/${id}/${variant}`, files[variant], true)
  await step('POST', `/${id}/complete`)
}
