-- Tattoos done in one session or in several (issue #56).
ALTER TABLE projects ADD COLUMN multi_session INTEGER NOT NULL DEFAULT 0 CHECK (multi_session IN (0, 1));
-- Those already stored take the kind their active appointments tell.
UPDATE projects SET multi_session = 1
  WHERE (SELECT COUNT(*) FROM appointments
    WHERE project_id = projects.id AND status != 'cancelled') > 1;
