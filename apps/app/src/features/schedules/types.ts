// The schedules (horarios) of the user, for example one for each semester, and the subjects in
// each one. Both are kept on this device, like the notes. A deleted one is marked with `deletedAt`
// and not removed, so it can be synced later without losing anything.

// The days of the week as the ISO standard numbers them: Monday is 1 and Sunday is 7.
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7]

// The kind of session of a subject: a class or a lab.
export type SessionKind = 'class' | 'lab'

export type Modality = 'in-person' | 'virtual'

export type Schedule = {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

// A subject in a schedule. It can be on several days of the week, at the same hours. Only the name
// and the days are needed: the rest is optional (the kind and the modality are null when not
// chosen, the hours are both null when not given, the room and the teacher are empty text).
export type ScheduleSubject = {
  id: string
  scheduleId: string
  name: string
  days: Weekday[]
  kind: SessionKind | null
  modality: Modality | null
  // Minutes since midnight: 8:30 is 510. The end is after the start, on the same day.
  startMinutes: number | null
  endMinutes: number | null
  room: string
  teacher: string
  // The color of its block in the calendar, as a hex.
  color: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

// What is asked of the user when a subject is added or changed.
export type ScheduleSubjectInput = {
  name: string
  days: readonly number[]
  kind?: SessionKind | null
  modality?: Modality | null
  startMinutes?: number | null
  endMinutes?: number | null
  room?: string
  teacher?: string
  color?: string
}
