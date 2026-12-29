import type { ListedProject, Project, ProjectData } from '../../shared/projects'
import { failure, load, request, type Failure } from '../api'

export type SaveResult =
  | { kind: 'saved'; project: Project }
  /** It has too many appointments to be of one session. */
  | { kind: 'several-sessions' }
  | { kind: Failure }

const id = encodeURIComponent

export const listProjects = (clientId: string, signal?: AbortSignal) =>
  load<ListedProject[]>(`/projects?clientId=${id(clientId)}`, signal)

export const getProject = (projectId: string, signal?: AbortSignal) =>
  load<Project>(`/projects/${id(projectId)}`, signal)

async function save(path: string, method: string, body: unknown): Promise<SaveResult> {
  try {
    const response = await request(path, method, body)
    if (response.status === 409) return { kind: 'several-sessions' }
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'saved', project: (await response.json()) as Project }
  } catch {
    return { kind: 'error' }
  }
}

export const createProject = (clientId: string, data: ProjectData) =>
  save('/projects', 'POST', { ...data, clientId })

export const updateProject = (projectId: string, data: ProjectData) =>
  save(`/projects/${id(projectId)}`, 'PUT', data)

export const setFinalImage = (projectId: string, imageId: string | null) =>
  save(`/projects/${id(projectId)}/final-image`, 'PUT', { imageId })
