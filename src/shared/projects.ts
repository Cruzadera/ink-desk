export const PROJECT_STATUSES = ['pending', 'in_progress', 'finished', 'archived'] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

/** Every detail is optional: an empty text means not recorded. */
export const PROJECT_TEXTS = ['description', 'bodyArea', 'size', 'style', 'notes'] as const

export type ProjectData = Record<(typeof PROJECT_TEXTS)[number], string> & {
  status: ProjectStatus
}

export interface Project extends ProjectData {
  id: string
  clientId: string
  /** The design agreed with the client, one of the project images. */
  finalImageId: string | null
}

/** A tattoo as listed, with the image that identifies it. */
export interface ListedProject extends Project {
  coverImageId: string | null
}
