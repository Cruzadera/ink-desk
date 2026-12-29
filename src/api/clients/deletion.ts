import type { ClientContents } from '../../shared/clients'
import { fileKey, VARIANTS } from '../../shared/images'
import type { ApiEnv } from '../access'

// The tattoos of one client, and their images: session photos are among those.
const TATTOOS = 'SELECT id FROM projects WHERE client_id = ?1'
const IMAGES = `SELECT image_id AS id FROM project_images WHERE project_id IN (${TATTOOS})`
// A list of ids in one value, as D1 limits how many a statement can bind.
const LISTED = 'SELECT value FROM json_each(?1)'

/** R2 removes up to this many files per call. */
const MAX_KEYS = 1000

/**
 * What deleting the client would remove. Unfinished uploads count too: a deletion that failed
 * leaves its images like that.
 */
export const clientContents = (env: ApiEnv, clientId: string) =>
  env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM projects WHERE client_id = ?1) AS tattoos,
       (SELECT COUNT(*) FROM appointments WHERE project_id IN (${TATTOOS})) AS appointments,
       (SELECT COUNT(*) FROM images WHERE id IN (${IMAGES})) AS images`,
  )
    .bind(clientId)
    .first<ClientContents>()

async function removeFiles(env: ApiEnv, keys: string[]) {
  for (let from = 0; from < keys.length; from += MAX_KEYS) {
    await env.FILES.delete(keys.slice(from, from + MAX_KEYS))
  }
}

/**
 * Deletes a client for good, with their tattoos, appointments, images and stored files.
 * The database and the files share no transaction: the records go last, so whatever fails can be
 * repeated and no file is left that nothing points to.
 */
export async function deleteClient(env: ApiEnv, clientId: string) {
  const { DB } = env
  const { results } = await DB.prepare(IMAGES).bind(clientId).all<{ id: string }>()
  const ids = results.map((image) => image.id)
  const listed = JSON.stringify(ids)
  const keys = ids.flatMap((id) => VARIANTS.map((variant) => fileKey(id, variant)))

  // Hidden first: a pending image is not listed, and an export does not require its files.
  await DB.prepare(`UPDATE images SET status = 'pending' WHERE id IN (${LISTED})`)
    .bind(listed)
    .run()
  await removeFiles(env, keys)
  // One transaction. It removes the images listed above only: one added meanwhile makes it fail,
  // and repeating the deletion takes that one too.
  await DB.batch([
    DB.prepare(`DELETE FROM appointment_images WHERE image_id IN (${LISTED})`).bind(listed),
    DB.prepare('UPDATE projects SET final_image_id = NULL WHERE client_id = ?1').bind(clientId),
    DB.prepare(`DELETE FROM project_images WHERE image_id IN (${LISTED})`).bind(listed),
    DB.prepare(`DELETE FROM images WHERE id IN (${LISTED})`).bind(listed),
    DB.prepare(`DELETE FROM appointments WHERE project_id IN (${TATTOOS})`).bind(clientId),
    DB.prepare('DELETE FROM projects WHERE client_id = ?1').bind(clientId),
    DB.prepare('DELETE FROM clients WHERE id = ?1').bind(clientId),
  ])
  // An upload under way may have stored a file again.
  await removeFiles(env, keys)
}
