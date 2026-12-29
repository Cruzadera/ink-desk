-- Tattoo projects (APP-07). Archived through their status, and deleted only with their client.
-- Created after images and clients: a dump only loads back with parents first.
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id),
  description TEXT NOT NULL DEFAULT '',
  body_area TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'finished', 'archived')),
  -- The design agreed with the client, one of the project images.
  final_image_id TEXT REFERENCES images(id),
  created_at TEXT NOT NULL
);
-- References and sketches of a project. An image belongs to one project at most.
CREATE TABLE project_images (
  image_id TEXT PRIMARY KEY REFERENCES images(id),
  project_id TEXT NOT NULL REFERENCES projects(id)
);
