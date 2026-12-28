import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react'
import type { ImageKind, StoredImage } from '../../shared/images'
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

async function listImages(): Promise<StoredImage[]> {
  const response = await fetch('/api/images', {
    redirect: 'manual',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  if (!response.ok) throw new Error(`Image list failed with ${response.status}`)
  return (await response.json()) as StoredImage[]
}

export function Images() {
  const [images, setImages] = useState<StoredImage[]>([])
  const [listFailed, setListFailed] = useState(false)
  const [kind, setKind] = useState<ImageKind>('reference')
  const upload = useSyncExternalStore(uploadStore.subscribe, uploadStore.getState)
  const [open, setOpen] = useState<StoredImage | null>(null)
  const viewer = useRef<HTMLDialogElement>(null)

  async function refresh() {
    try {
      setImages(await listImages())
      setListFailed(false)
    } catch {
      setListFailed(true)
    }
  }

  // Loads on arrival and again after an upload, even one finished from another screen.
  const uploaded = upload.kind === 'done'
  useEffect(() => {
    listImages().then(
      (list) => {
        setImages(list)
        setListFailed(false)
      },
      () => setListFailed(true),
    )
  }, [uploaded])

  useEffect(() => {
    if (open) viewer.current?.showModal()
  }, [open])

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    // Allows choosing the same file again.
    input.value = ''
    if (file) void uploadStore.send(() => prepareImage(file, kind))
  }

  const uploading = upload.kind === 'uploading'

  return (
    <section className="card" aria-labelledby="images-title">
      <h2 id="images-title">Imágenes</h2>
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
        {upload.kind === 'done' && 'Imagen guardada'}
        {upload.kind === 'failed' && upload.message}
      </p>
      {upload.kind === 'failed' && upload.retry && (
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
        {images.map((image) => (
          <li key={image.id}>
            <button type="button" onClick={() => setOpen(image)}>
              <img src={`/api/images/${image.id}/thumbnail`} alt={KIND_LABELS[image.kind]} />
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <dialog ref={viewer} onClose={() => setOpen(null)}>
          <img src={`/api/images/${open.id}/view`} alt={KIND_LABELS[open.kind]} />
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
