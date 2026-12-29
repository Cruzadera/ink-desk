-- Sessions of a tattoo (APP-08). The client is the one of the project.
-- Cancelled through their status, which keeps them, deleting is for good. No duration or end time.
CREATE TABLE appointments (
  -- Made by the form that books it, so sending it twice stores one.
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  -- UTC, shown in Europe/Madrid (DT10).
  starts_at TEXT NOT NULL,
  -- Informative only, empty when not agreed yet.
  price_cents INTEGER CHECK (price_cents >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TEXT NOT NULL
);
CREATE INDEX appointments_start ON appointments (starts_at);
