import { describe, expect, it, vi } from 'vitest'
import { checkFile, fitWithin, UploadError, uploadImage, type PreparedImage } from './upload'

const prepared: PreparedImage = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'sketch',
  format: 'image/heic',
  files: {
    original: new Blob(['original']),
    view: new Blob(['view']),
    thumbnail: new Blob(['th']),
  },
}

const server = (...statuses: [number, string?][]) => {
  const answers = [...statuses]
  return vi.fn<typeof fetch>(async () => {
    const [status, error] = answers.shift() ?? [204]
    return new Response(error ? JSON.stringify({ error }) : null, { status })
  })
}

describe('uploadImage', () => {
  it('reserves the image, sends the three files and completes it', async () => {
    const send = server()

    await uploadImage(prepared, send)

    expect(send.mock.calls.map(([url, init]) => [init?.method, url])).toEqual([
      ['POST', '/api/images'],
      ['PUT', `/api/images/${prepared.id}/original`],
      ['PUT', `/api/images/${prepared.id}/view`],
      ['PUT', `/api/images/${prepared.id}/thumbnail`],
      ['POST', `/api/images/${prepared.id}/complete`],
    ])
    expect(JSON.parse(send.mock.calls[0]![1]!.body as string)).toEqual({
      id: prepared.id,
      kind: 'sketch',
      format: 'image/heic',
      sizes: { original: 8, view: 4, thumbnail: 2 },
    })
    expect(send.mock.calls[1]![1]!.body).toBe(prepared.files.original)
  })

  it.each([
    [413, 'file_too_large', 'El archivo supera el máximo de 20 MB.'],
    [507, 'quota_exceeded', 'No queda espacio: se ha alcanzado el máximo de 8 GB.'],
    [415, 'unsupported_format', 'Formato no admitido. Usa JPEG, PNG, WebP o HEIC.'],
    [401, 'unauthorized', 'La sesión ha caducado. Inicia sesión y vuelve a elegir la imagen.'],
    [503, 'storage_unavailable', 'No se ha podido subir la imagen. Inténtalo de nuevo.'],
  ])('explains a %i %s answer and stops', async (status, error, message) => {
    const send = server([status, error])

    await expect(uploadImage(prepared, send)).rejects.toThrow(new UploadError(message))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('reports a lost connection', async () => {
    const send = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('offline')))

    await expect(uploadImage(prepared, send)).rejects.toThrow(
      'No se ha podido subir la imagen. Inténtalo de nuevo.',
    )
  })

  it('finishes an upload that had already completed', async () => {
    const send = server([200], [409, 'conflict'])

    await uploadImage(prepared, send)

    expect(send.mock.calls.at(-1)![0]).toBe(`/api/images/${prepared.id}/complete`)
  })
})

describe('checkFile', () => {
  const heic = new Uint8Array([0, 0, 0, 24, ...new TextEncoder().encode('ftypheic')])

  it('reads the format from the content, not from the name', async () => {
    await expect(checkFile(new File([heic], 'photo.jpg'))).resolves.toBe('image/heic')
  })

  it('refuses a file above 20 MB before reading it', async () => {
    const file = new File([new Uint8Array(20_000_001)], 'big.jpg')

    await expect(checkFile(file)).rejects.toThrow('El archivo supera el máximo de 20 MB.')
  })

  it('refuses a file that is not a supported image', async () => {
    await expect(checkFile(new File(['<svg/>'], 'a.svg'))).rejects.toThrow(
      'Formato no admitido. Usa JPEG, PNG, WebP o HEIC.',
    )
  })
})

describe('fitWithin', () => {
  it.each([
    [{ width: 4032, height: 3024 }, 2048, { width: 2048, height: 1536 }],
    [{ width: 3024, height: 4032 }, 320, { width: 240, height: 320 }],
    [{ width: 100, height: 50 }, 320, { width: 100, height: 50 }],
  ])('scales %o to at most %i', (size, max, expected) => {
    expect(fitWithin(size, max)).toEqual(expected)
  })
})
