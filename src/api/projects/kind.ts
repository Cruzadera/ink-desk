/**
 * Whether a tattoo of one session is already held by an active appointment, so it takes no other.
 * Used where `projects` is the table read. `except` is the appointment that does not count: `?` to
 * bind it, or `''` to count them all.
 */
export const takenBy = (except: '?' | "''") => `projects.multi_session = 0 AND EXISTS
  (SELECT 1 FROM appointments held WHERE held.project_id = projects.id
     AND held.status != 'cancelled' AND held.id != ${except})`
