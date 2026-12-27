-- Private reference images (APP-04). The id is the stable file key in R2 and survives exports.
CREATE TABLE images (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('reference', 'sketch')),
  format TEXT NOT NULL,
  original_bytes INTEGER NOT NULL,
  view_bytes INTEGER NOT NULL,
  thumbnail_bytes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready')),
  created_at TEXT NOT NULL
);
