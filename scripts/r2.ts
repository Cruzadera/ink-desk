// Stored files through the R2 S3 API: far faster than one `wrangler` process per file, and able to work with a
// token scoped to one bucket (APP-12).
import { AwsClient } from 'aws4fetch'

export function r2FromEnv(
  bucket: string,
  jurisdiction: string | undefined,
  env: Record<string, string | undefined> = process.env,
) {
  const accessKeyId = env.R2_ACCESS_KEY_ID
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY
  if (!accessKeyId && !secretAccessKey) return null
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('Set both R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY, or neither')
  }

  const account = env.CLOUDFLARE_ACCOUNT_ID
  if (!env.R2_ENDPOINT && !account) {
    throw new Error('Set CLOUDFLARE_ACCOUNT_ID to reach R2 through its S3 API')
  }
  const host = [account, jurisdiction, 'r2.cloudflarestorage.com'].filter(Boolean).join('.')
  const endpoint = env.R2_ENDPOINT ?? `https://${host}`

  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' })
  const url = (key: string) => `${endpoint}/${bucket}/${key}`

  return {
    url,
    async get(key: string): Promise<Buffer | null> {
      const response = await client.fetch(url(key))
      // Only a missing key means absent: a wrong bucket also answers 404.
      if (response.status === 404 && (await response.clone().text()).includes('NoSuchKey')) {
        return null
      }
      if (!response.ok) throw new Error(`R2 answered ${response.status} reading ${key}`)
      return Buffer.from(await response.arrayBuffer())
    },
    async put(key: string, content: Buffer) {
      const response = await client.fetch(url(key), {
        method: 'PUT',
        body: new Uint8Array(content),
      })
      if (!response.ok) throw new Error(`R2 answered ${response.status} writing ${key}`)
    },
  }
}
