import { WEEKDAYS } from './types'
import type { Modality, ScheduleSubject, ScheduleSubjectInput, SessionKind, Weekday } from './types'

export const MAX_SUBJECT_NAME = 80
export const MAX_ROOM = 40
export const MAX_TEACHER = 80
export const MINUTES_PER_DAY = 24 * 60

// The colors the blocks of a schedule are given, one after the other. Yellow is not here: it is
// reserved for notes in conflict.
export const SUBJECT_COLORS: readonly string[] = [
  '#2563eb',
  '#16a34a',
  '#ea580c',
  '#7c3aed',
  '#0d9488',
  '#db2777',
  '#dc2626',
  '#6b7280',
]

// The color for the next subject: the first one that no subject uses; when all are used, the one
// that is used the least.
export function nextSubjectColor(used: readonly string[]): string {
  const counts = SUBJECT_COLORS.map(
    (color) => used.filter((candidate) => candidate.toLowerCase() === color).length,
  )
  const fewest = Math.min(...counts)
  return SUBJECT_COLORS[counts.indexOf(fewest)] ?? SUBJECT_COLORS[0]!
}

export type SubjectProblem = 'empty-name' | 'no-days' | 'incomplete-time' | 'bad-time'

export type ValidSubject = Pick<
  ScheduleSubject,
  'name' | 'days' | 'kind' | 'modality' | 'startMinutes' | 'endMinutes' | 'room' | 'teacher'
>

function isWeekday(value: number): value is Weekday {
  return (WEEKDAYS as readonly number[]).includes(value)
}

function isMinute(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}

function kindOf(value: SessionKind | null | undefined): SessionKind | null {
  return value === 'class' || value === 'lab' ? value : null
}

function modalityOf(value: Modality | null | undefined): Modality | null {
  return value === 'in-person' || value === 'virtual' ? value : null
}

// Checks what the user wrote and gives it clean: the name and the days are needed, the hours come
// as a pair (start and end, with the end after the start) or not at all, and everything else is
// optional. The days come without repeats and in order of the week.
export function validateSubject(
  input: ScheduleSubjectInput,
): { ok: true; value: ValidSubject } | { ok: false; problem: SubjectProblem } {
  const name = input.name.trim().slice(0, MAX_SUBJECT_NAME)
  if (name === '') return { ok: false, problem: 'empty-name' }
  const days = [...new Set(input.days)].filter(isWeekday).sort((a, b) => a - b)
  if (days.length === 0) return { ok: false, problem: 'no-days' }

  const start = input.startMinutes ?? null
  const end = input.endMinutes ?? null
  if ((start === null) !== (end === null)) return { ok: false, problem: 'incomplete-time' }
  if (start !== null && end !== null) {
    if (!isMinute(start, MINUTES_PER_DAY - 1) || !isMinute(end, MINUTES_PER_DAY) || end <= start) {
      return { ok: false, problem: 'bad-time' }
    }
  }
  return {
    ok: true,
    value: {
      name,
      days,
      kind: kindOf(input.kind),
      modality: modalityOf(input.modality),
      startMinutes: start,
      endMinutes: end,
      room: (input.room ?? '').trim().slice(0, MAX_ROOM),
      teacher: (input.teacher ?? '').trim().slice(0, MAX_TEACHER),
    },
  }
}

// A subject that is in the same place of the week as another one.
export type Clash = { subject: ScheduleSubject; day: Weekday }

type Placed = Pick<ScheduleSubject, 'days' | 'startMinutes' | 'endMinutes'>

// Two subjects clash when they share a day and their hours overlap. One that starts when the other
// ends does not clash. A subject without hours takes no time of the day, so it never clashes.
export function findClashes(subject: Placed, others: readonly ScheduleSubject[]): Clash[] {
  const { startMinutes: start, endMinutes: end } = subject
  if (start === null || end === null) return []
  const clashes: Clash[] = []
  for (const other of others) {
    if (other.deletedAt !== null || other.startMinutes === null || other.endMinutes === null) {
      continue
    }
    if (start >= other.endMinutes || other.startMinutes >= end) continue
    for (const day of subject.days) {
      if (other.days.includes(day)) clashes.push({ subject: other, day })
    }
  }
  return clashes
}

export function createSubject(
  scheduleId: string,
  value: ValidSubject,
  color: string,
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): ScheduleSubject {
  return { id, scheduleId, ...value, color, createdAt: now, updatedAt: now, deletedAt: null }
}

export function changeSubject(
  subject: ScheduleSubject,
  value: ValidSubject,
  color: string | undefined,
  now: number = Date.now(),
): ScheduleSubject {
  return { ...subject, ...value, color: color ?? subject.color, updatedAt: now }
}

export function markSubjectDeleted(
  subject: ScheduleSubject,
  now: number = Date.now(),
): ScheduleSubject {
  return { ...subject, deletedAt: now, updatedAt: now }
}
