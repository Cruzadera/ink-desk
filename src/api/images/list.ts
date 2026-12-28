import type { StoredImage } from '../../shared/images'
import type { ApiEnv } from '../access'

/** Completed images, newest first: all of them, or those of one project. */
export async function listImages(env: ApiEnv, projectId?: string): Promise<StoredImage[]> {
  const columns = `id, kind, format, images.created_at AS createdAt,
    appointment_images.appointment_id AS appointmentId`
  const photos = 'LEFT JOIN appointment_images ON appointment_images.image_id = id'
  const order = 'ORDER BY images.created_at DESC, id'
  const statement =
    projectId === undefined
      ? env.DB.prepare(`SELECT ${columns} FROM images ${photos} WHERE status = 'ready' ${order}`)
      : env.DB.prepare(
          `SELECT ${columns} FROM images
           JOIN project_images ON project_images.image_id = id ${photos}
           WHERE status = 'ready' AND project_id = ? ${order}`,
        ).bind(projectId)
  return (await statement.all<StoredImage>()).results
}
