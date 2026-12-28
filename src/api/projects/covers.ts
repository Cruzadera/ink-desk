/**
 * The image a tattoo shows in lists: its final design, else its newest finished upload.
 * A column expression for queries over `projects`.
 */
export const COVER_IMAGE = `COALESCE(projects.final_image_id, (
  SELECT images.id FROM project_images JOIN images ON images.id = project_images.image_id
  WHERE project_images.project_id = projects.id AND images.status = 'ready'
  ORDER BY images.created_at DESC, images.id LIMIT 1
))`
