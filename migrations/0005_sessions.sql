-- Session history (APP-10). The version grows with every change, so an edit made over an
-- outdated copy is detected instead of replacing the newer one.
ALTER TABLE appointments ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE appointments ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
-- Progress photos of one session. They are also images of its tattoo (project_images).
-- Created after appointments: a dump only loads back with parents first.
CREATE TABLE appointment_images (
  image_id TEXT PRIMARY KEY REFERENCES images(id),
  appointment_id TEXT NOT NULL REFERENCES appointments(id)
);
