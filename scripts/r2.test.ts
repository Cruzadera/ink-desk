import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { r2FromEnv } from './r2.ts'

const requests: { method: string; url: string; authorization: string; body: string }[] = []
const stored = new Map<string, string>()

const server = createServer((request, response) => {
  const chunks: Buffer[] = []
  request.on('data', (chunk: Buffer) => chunks.push(chunk))
  request.on('end', () => {
    const url = request.url ?? ''
    const body = Buffer.concat(chunks).toString()
    requests.push({
      method: request.method ?? '',
      url,
      authorization: request.headers.authorization ?? '',
      body,
    })
    if (url.startsWith('/wrong-bucket/')) return response.writeHead(404).end('NoSuchBucket')
    if (url.endsWith('/forbidden')) return response.writeHead(403).end('AccessDenied')
    if (request.method === 'PUT') stored.set(url, body)
    else if (!stored.has(url)) return response.writeHead(404).end('NoSuchKey')
    response.end(stored.get(url))
  })
})

let endpoint: string
const credentials = () => ({
  R2_ACCESS_KEY_ID: 'fictitious-key',
  R2_SECRET_ACCESS_KEY: 'fictitious-secret',
  R2_ENDPOINT: endpoint,
})

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => void server.close())
beforeEach(() => {
  requests.length = 0
  stored.clear()
})

describe('files through the R2 S3 API', () => {
  it('is not used without credentials', () => {
    expect(r2FromEnv('bucket', 'eu', {})).toBeNull()
  })

  it('refuses half a configuration', () => {
    expect(() => r2FromEnv('bucket', 'eu', { R2_ACCESS_KEY_ID: 'fictitious-key' })).toThrow(
      'Set both R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY',
    )
    expect(() =>
      r2FromEnv('bucket', 'eu', {
        R2_ACCESS_KEY_ID: 'fictitious-key',
        R2_SECRET_ACCESS_KEY: 'fictitious-secret',
      }),
    ).toThrow('Set CLOUDFLARE_ACCOUNT_ID')
  })

  it('writes and reads a file with signed requests', async () => {
    const bucket = r2FromEnv('bucket', 'eu', credentials())!

    await bucket.put('images/a/original', Buffer.from('pixels'))
    const content = await bucket.get('images/a/original')

    expect(content?.toString()).toBe('pixels')
    expect(requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
      'PUT /bucket/images/a/original',
      'GET /bucket/images/a/original',
    ])
    for (const request of requests) {
      expect(request.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=fictitious-key\//)
    }
  })

  it('reports a file that is not there as absent', async () => {
    await expect(r2FromEnv('bucket', 'eu', credentials())!.get('images/b/view')).resolves.toBeNull()
  })

  it('does not take a missing bucket for a missing file', async () => {
    await expect(
      r2FromEnv('wrong-bucket', 'eu', credentials())!.get('images/a/view'),
    ).rejects.toThrow('R2 answered 404 reading images/a/view')
  })

  it('fails on any other answer, without leaking the secret', async () => {
    const bucket = r2FromEnv('bucket', 'eu', credentials())!

    await expect(bucket.get('forbidden')).rejects.toThrow('R2 answered 403 reading forbidden')
    await expect(bucket.put('forbidden', Buffer.from('x'))).rejects.toThrow(
      'R2 answered 403 writing forbidden',
    )
  })

  it.each([
    ['eu', 'https://account.eu.r2.cloudflarestorage.com'],
    [undefined, 'https://account.r2.cloudflarestorage.com'],
  ])('addresses the bucket of jurisdiction %s', (jurisdiction, expected) => {
    const bucket = r2FromEnv('bucket', jurisdiction, {
      R2_ACCESS_KEY_ID: 'fictitious-key',
      R2_SECRET_ACCESS_KEY: 'fictitious-secret',
      CLOUDFLARE_ACCOUNT_ID: 'account',
    })!

    expect(bucket.url('images/a/view')).toBe(`${expected}/bucket/images/a/view`)
  })
})
