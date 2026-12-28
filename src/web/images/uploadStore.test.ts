import { describe, expect, it, vi } from 'vitest'
import { FAILED, UploadError, type PreparedImage } from './upload'
import { createUploadStore } from './uploadStore'

const prepared = { id: 'one' } as PreparedImage

describe('createUploadStore', () => {
  it('keeps a failed image until it is retried, with nobody watching', async () => {
    const upload = vi
      .fn<(image: PreparedImage) => Promise<void>>()
      .mockRejectedValueOnce(new UploadError(FAILED))
      .mockResolvedValue()
    const store = createUploadStore(upload)

    await store.send(async () => prepared)

    expect(store.getState()).toEqual({ kind: 'failed', message: FAILED, retry: prepared })
    await store.retry()
    expect(upload).toHaveBeenLastCalledWith(prepared)
    expect(store.getState()).toEqual({ kind: 'done' })
  })

  it('offers no retry when the file itself is refused', async () => {
    const store = createUploadStore(vi.fn())

    await store.send(async () => {
      throw new UploadError('Bad file')
    })

    expect(store.getState()).toEqual({ kind: 'failed', message: 'Bad file', retry: undefined })
  })

  it('tells subscribers and ignores a second image while one is uploading', async () => {
    const upload = vi.fn(async () => {})
    const store = createUploadStore(upload)
    const seen: string[] = []
    store.subscribe(() => seen.push(store.getState().kind))

    const first = store.send(async () => prepared)
    await store.send(async () => prepared)
    await first

    expect(upload).toHaveBeenCalledTimes(1)
    expect(seen).toEqual(['uploading', 'done'])
  })
})
