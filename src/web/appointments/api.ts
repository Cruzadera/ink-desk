import {
  formatTime,
  studioDate,
  type Appointment,
  type AppointmentStatus,
} from '../../shared/appointments'
import { failure, load, request, type Failure } from '../api'

export type Booking = {
  id: string
  date: string
  time: string
  priceCents: number | null
  status: AppointmentStatus
  allowSameStart: boolean
} & ({ projectId: string } | { clientId: string; description: string; multiSession: boolean })

export type BookResult =
  | { kind: 'saved'; appointment: Appointment }
  | { kind: 'same-start'; matches: Appointment[] }
  | { kind: 'already-saved'; appointment: Appointment }
  /** Its tattoo is of one session, and has its appointment. */
  | { kind: 'one-session' }
  | { kind: Failure }

export const getAppointment = (id: string, signal?: AbortSignal) =>
  load<Appointment>(`/appointments/${encodeURIComponent(id)}`, signal)

export const listAppointments = (from: string, to: string, signal?: AbortSignal) =>
  load<Appointment[]>(`/appointments?from=${from}&to=${to}`, signal)

export async function bookAppointment(booking: Booking): Promise<BookResult> {
  try {
    const response = await request('/appointments', 'POST', booking)
    if (response.status === 409) {
      const body = (await response.json()) as
        | { error: 'same_start'; matches: Appointment[] }
        | { error: 'already_saved'; appointment: Appointment }
        | { error: 'one_session' }
      if (body.error === 'one_session') return { kind: 'one-session' }
      return body.error === 'same_start'
        ? { kind: 'same-start', matches: body.matches }
        : { kind: 'already-saved', appointment: body.appointment }
    }
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'saved', appointment: (await response.json()) as Appointment }
  } catch {
    return { kind: 'error' }
  }
}

/** The whole editable state of an appointment, with the version it was changed from. */
export interface Change {
  version: number
  date: string
  time: string
  priceCents: number | null
  status: AppointmentStatus
  notes: string
  allowSameStart: boolean
}

export type ChangeResult =
  | { kind: 'saved'; appointment: Appointment }
  | { kind: 'same-start'; matches: Appointment[] }
  | { kind: 'changed'; appointment: Appointment }
  | { kind: 'one-session' }
  | { kind: Failure }

/** The stored appointment as a change that would leave it as it is. */
export const unchanged = (appointment: Appointment): Change => ({
  version: appointment.version,
  date: studioDate(appointment.startsAt),
  time: formatTime(appointment.startsAt),
  priceCents: appointment.priceCents,
  status: appointment.status,
  notes: appointment.notes,
  allowSameStart: false,
})

export async function changeAppointment(id: string, change: Change): Promise<ChangeResult> {
  try {
    const response = await request(`/appointments/${encodeURIComponent(id)}`, 'PUT', change)
    if (response.status === 409) {
      const body = (await response.json()) as
        | { error: 'same_start'; matches: Appointment[] }
        | { error: 'changed'; appointment: Appointment }
        | { error: 'one_session' }
      if (body.error === 'one_session') return { kind: 'one-session' }
      return body.error === 'same_start'
        ? { kind: 'same-start', matches: body.matches }
        : { kind: 'changed', appointment: body.appointment }
    }
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'saved', appointment: (await response.json()) as Appointment }
  } catch {
    return { kind: 'error' }
  }
}

export type DeleteResult =
  { kind: 'deleted' } | { kind: 'changed'; appointment: Appointment } | { kind: Failure }

/** Deletes an appointment for good, only if it is still at the version it was opened with. */
export async function deleteAppointment(id: string, version: number): Promise<DeleteResult> {
  try {
    const path = `/appointments/${encodeURIComponent(id)}?version=${version}`
    const response = await request(path, 'DELETE')
    if (response.status === 409) {
      const { appointment } = (await response.json()) as { appointment: Appointment }
      return { kind: 'changed', appointment }
    }
    return response.ok ? { kind: 'deleted' } : { kind: failure(response) }
  } catch {
    return { kind: 'error' }
  }
}

export const listClientAppointments = (clientId: string, signal?: AbortSignal) =>
  load<Appointment[]>(`/appointments?clientId=${encodeURIComponent(clientId)}`, signal)
