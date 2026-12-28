import { FAILED, UploadError, uploadImage, type PreparedImage } from './upload'

export type UploadState = { projectId?: string; appointmentId?: string } & (
  | { kind: 'idle' }
  | { kind: 'uploading' }
  | { kind: 'done' }
  | { kind: 'failed'; message: string; retry?: PreparedImage }
)

/** Holds the upload outside the screens, so leaving one does not discard it. */
export function createUploadStore(upload: (image: PreparedImage) => Promise<void> = uploadImage) {
  let state: UploadState = { kind: 'idle' }
  const listeners = new Set<() => void>()

  function set(next: UploadState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  async function send(
    prepare: () => Promise<PreparedImage>,
    projectId?: string,
    appointmentId?: string,
  ) {
    if (state.kind === 'uploading') return
    const target = { projectId, appointmentId }
    set({ kind: 'uploading', ...target })
    let prepared: PreparedImage | undefined
    try {
      prepared = await prepare()
      await upload(prepared)
    } catch (error) {
      const message = error instanceof UploadError ? error.message : FAILED
      // Without a prepared image the file itself was refused: retrying cannot help.
      set({ kind: 'failed', message, retry: prepared, ...target })
      return
    }
    set({ kind: 'done', ...target })
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    send,
    async retry() {
      if (state.kind !== 'failed' || !state.retry) return
      const image = state.retry
      await send(async () => image, image.projectId, image.appointmentId)
    },
  }
}

export const uploadStore = createUploadStore()
