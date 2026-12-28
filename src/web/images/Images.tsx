import { useEffect, useId, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react'
import type { ImageKind, StoredImage } from '../../shared/images'
import { request } from '../api'
import { Icon } from '../ui/Icon'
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
  /** Shows and uploads the progress photos of one session of that tattoo. */
  appointmentId?: string
  /** Only to look at them, as while preparing a session. */
  readOnly?: boolean
}

export function Images({ projectId, finalImageId, onFinal, appointmentId, readOnly }: Props) {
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
    if (!file) return
    void uploadStore.send(
      () => prepareImage(file, kind, projectId, appointmentId),
      projectId,
      appointmentId,
    )
  }

  const titleId = useId()
  const uploading = upload.kind === 'uploading'
  // The upload is shared by every screen: only its own one reports it.
  const own = upload.projectId === projectId && upload.appointmentId === appointmentId
  const label = (image: StoredImage) => {
    if (image.id === finalImageId) return 'Diseño final'
    return image.appointmentId ? 'Foto de sesión' : KIND_LABELS[image.kind]
  }
  // On a tattoo, the agreed design is shown apart and larger.
  const final = images.find((image) => image.id === finalImageId)
  // A session shows its own photos, and to prepare it only the references and sketches.
  const listed = appointmentId
    ? images.filter((image) => image.appointmentId === appointmentId)
    : images.filter((image) => image !== final && !(readOnly && image.appointmentId))

  return (
    <>
      {projectId && !appointmentId && (
        <section className="card hero" aria-label="Diseño final">
          {finalImageId ? (
            <button type="button" onClick={() => final && setOpen(final)}>
              <img src={`/api/images/${finalImageId}/view`} alt="Diseño final" />
              <span className="tag" aria-hidden="true">
                Diseño final
              </span>
            </button>
          ) : (
            <p className="empty muted">
              <Icon name="image" />
              Todavía no hay diseño final.
              {!readOnly && ' Abre una imagen para marcarla.'}
            </p>
          )}
        </section>
      )}
      {/* Only to look at, an empty window would say nothing. */}
      {(!readOnly || listed.length > 0 || listFailed) && (
        <section className="card attachments" aria-labelledby={titleId}>
          <h2 id={titleId}>
            {appointmentId
              ? 'Fotos de la sesión'
              : projectId
                ? 'Referencias y bocetos'
                : 'Imágenes'}
          </h2>
          {!readOnly && (
            <>
              <div className="upload">
                {!appointmentId && (
                  <label className="field">
                    Tipo
                    <select
                      value={kind}
                      onChange={(event) => setKind(event.target.value as ImageKind)}
                    >
                      {Object.entries(KIND_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="button file">
                  <Icon name="plus" />
                  {appointmentId ? 'Añadir foto' : 'Añadir imagen'}
                  <input type="file" accept={ACCEPT} disabled={uploading} onChange={pick} />
                </label>
              </div>
              <p className="muted hint">Máximo 20 MB.</p>
              <p role="status">
                {uploading && 'Subiendo imagen…'}
                {own && upload.kind === 'done' && 'Imagen guardada'}
                {own && upload.kind === 'failed' && upload.message}
              </p>
              {own && upload.kind === 'failed' && upload.retry && (
                <button type="button" className="button" onClick={() => void uploadStore.retry()}>
                  Reintentar
                </button>
              )}
            </>
          )}
          {listFailed && (
            <p role="alert">
              No se han podido cargar las imágenes.{' '}
              <button type="button" className="button" onClick={() => void refresh()}>
                Volver a cargar
              </button>
            </p>
          )}
          <ul className="gallery">
            {listed.map((image) => (
              <li key={image.id}>
                <button type="button" onClick={() => setOpen(image)}>
                  <img src={`/api/images/${image.id}/thumbnail`} alt={label(image)} />
                </button>
                <span className="muted" aria-hidden="true">
                  {label(image)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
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
    </>
  )
}
