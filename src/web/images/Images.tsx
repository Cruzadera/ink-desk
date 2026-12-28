import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react'
import type { ImageKind, StoredImage } from '../../shared/images'
import { request } from '../api'
import { prepareImage } from './prepare'
import { uploadStore } from './uploadStore'

const KIND_LABELS: Record<ImageKind, string> = { reference: 'Referencia', sketch: 'Boceto' }
const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}
// Listing HEIC keeps iOS from converting it, so the original arrives untouched.
const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

async function listImages(projectId?: string): Promise<StoredImage[]> {
  const path = projectId ? `/projects/${encodeURIComponent(projectId)}/images` : '/images'
  const response = await request(path)
  if (!response.ok) throw new Error(`Image list failed with ${response.status}`)
  return (await response.json()) as StoredImage[]
}

interface Props {
  /** Shows and uploads the images of one tattoo; without it, all of them. */
  projectId?: string
  finalImageId?: string | null
  onFinal?: (imageId: string | null) => void
}

export function Images({ projectId, finalImageId, onFinal }: Props) {
  const [images, setImages] = useState<StoredImage[]>([])
  const [listFailed, setListFailed] = useState(false)
  const [kind, setKind] = useState<ImageKind>('reference')
  const upload = useSyncExternalStore(uploadStore.subscribe, uploadStore.getState)
  const [open, setOpen] = useState<StoredImage | null>(null)
  const viewer = useRef<HTMLDialogElement>(null)

  async function refresh() {
    try {
      setImages(await listImages(projectId))
      setListFailed(false)
    } catch {
      setListFailed(true)
    }
  }

  // Loads on arrival and again after an upload, even one finished from another screen.
  const uploaded = upload.kind === 'done'
  useEffect(() => {
    listImages(projectId).then(
      (list) => {
        setImages(list)
        setListFailed(false)
      },
      () => setListFailed(true),
    )
  }, [uploaded, projectId])

  useEffect(() => {
    if (open) viewer.current?.showModal()
  }, [open])

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    // Allows choosing the same file again.
    input.value = ''
    if (file) void uploadStore.send(() => prepareImage(file, kind, projectId), projectId)
  }

  const uploading = upload.kind === 'uploading'
  // The upload is shared by every screen: only its own one reports it.
  const own = upload.projectId === projectId
  const label = (image: StoredImage) =>
    image.id === finalImageId ? 'Diseño final' : KIND_LABELS[image.kind]
  // The agreed design goes first.
  const sorted = [...images].sort(
    (a, b) => Number(b.id === finalImageId) - Number(a.id === finalImageId),
  )

  return (
    <section className="card" aria-labelledby="images-title">
      <h2 id="images-title">{projectId ? 'Referencias y bocetos' : 'Imágenes'}</h2>
      <label className="field">
        Tipo
        <select value={kind} onChange={(event) => setKind(event.target.value as ImageKind)}>
          {Object.entries(KIND_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Añadir imagen (máximo 20 MB)
        <input type="file" accept={ACCEPT} disabled={uploading} onChange={pick} />
      </label>
      <p role="status">
        {uploading && 'Subiendo imagen…'}
        {own && upload.kind === 'done' && 'Imagen guardada'}
        {own && upload.kind === 'failed' && upload.message}
      </p>
      {own && upload.kind === 'failed' && upload.retry && (
        <button type="button" onClick={() => void uploadStore.retry()}>
          Reintentar
        </button>
      )}
      {listFailed && (
        <p role="alert">
          No se han podido cargar las imágenes.{' '}
          <button type="button" onClick={() => void refresh()}>
            Volver a cargar
          </button>
        </p>
      )}
      <ul className="gallery">
        {sorted.map((image) => (
          <li key={image.id}>
            <button type="button" onClick={() => setOpen(image)}>
              <img src={`/api/images/${image.id}/thumbnail`} alt={label(image)} />
            </button>
            <span className={image.id === finalImageId ? 'tag' : 'muted'} aria-hidden="true">
              {label(image)}
            </span>
          </li>
        ))}
      </ul>
      {open && (
        <dialog ref={viewer} onClose={() => setOpen(null)}>
          <img src={`/api/images/${open.id}/view`} alt={label(open)} />
          {onFinal && (
            <button
              type="button"
              className="button"
              onClick={() => {
                onFinal(open.id === finalImageId ? null : open.id)
                viewer.current?.close()
              }}
            >
              {open.id === finalImageId ? 'Quitar como diseño final' : 'Marcar como diseño final'}
            </button>
          )}
          <a
            href={`/api/images/${open.id}/original`}
            download={`inkdesk-${open.id}.${EXTENSIONS[open.format]}`}
          >
            Descargar original
          </a>
          <form method="dialog">
            <button>Cerrar</button>
          </form>
        </dialog>
      )}
    </section>
  )
}
