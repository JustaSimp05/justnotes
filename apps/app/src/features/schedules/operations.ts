import { db } from '../notes/db'
import { cleanScheduleName, createSchedule, markScheduleDeleted, renameSchedule } from './schedule'
import {
  changeSubject,
  createSubject,
  findClashes,
  markSubjectDeleted,
  nextSubjectColor,
  validateSubject,
} from './subject'
import type { Clash, SubjectProblem } from './subject'
import { getSchedule, getSubject, listSubjects, saveSchedule, saveSubject } from './storage'
import type { Schedule, ScheduleSubject, ScheduleSubjectInput } from './types'

export type ScheduleResult =
  { ok: true; schedule: Schedule } | { ok: false; reason: 'empty-name' | 'not-found' }

// What went wrong when a subject was added or changed. A clash is not a mistake in what was
// written but a subject already there at the same time: the screen says which ones, so the user
// can change one of them. Nothing is saved in any of these cases.
export type SubjectResult =
  | { ok: true; subject: ScheduleSubject }
  | { ok: false; reason: SubjectProblem | 'not-found' }
  | { ok: false; reason: 'clash'; clashes: Clash[] }

export async function addSchedule(name: string, now: number = Date.now()): Promise<ScheduleResult> {
  if (cleanScheduleName(name) === '') return { ok: false, reason: 'empty-name' }
  const schedule = createSchedule(name, now)
  await saveSchedule(schedule)
  return { ok: true, schedule }
}

export async function updateScheduleName(
  id: string,
  name: string,
  now: number = Date.now(),
): Promise<ScheduleResult> {
  if (cleanScheduleName(name) === '') return { ok: false, reason: 'empty-name' }
  const schedule = await getSchedule(id)
  if (!schedule || schedule.deletedAt !== null) return { ok: false, reason: 'not-found' }
  const renamed = renameSchedule(schedule, name, now)
  await saveSchedule(renamed)
  return { ok: true, schedule: renamed }
}

// Deletes a schedule together with its subjects, in one step.
export async function deleteSchedule(id: string, now: number = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.schedules, db.scheduleSubjects, async () => {
    const schedule = await getSchedule(id)
    if (!schedule || schedule.deletedAt !== null) return false
    for (const subject of await listSubjects(id)) {
      await saveSubject(markSubjectDeleted(subject, now))
    }
    await saveSchedule(markScheduleDeleted(schedule, now))
    return true
  })
}

export async function addSubject(
  scheduleId: string,
  input: ScheduleSubjectInput,
  now: number = Date.now(),
): Promise<SubjectResult> {
  return db.transaction('rw', db.schedules, db.scheduleSubjects, async () => {
    const schedule = await getSchedule(scheduleId)
    if (!schedule || schedule.deletedAt !== null) return { ok: false, reason: 'not-found' }
    const checked = validateSubject(input)
    if (!checked.ok) return { ok: false, reason: checked.problem }
    const others = await listSubjects(scheduleId)
    const clashes = findClashes(checked.value, others)
    if (clashes.length > 0) return { ok: false, reason: 'clash', clashes }
    // The color asked for, or the next one that is not used yet.
    const color = input.color ?? nextSubjectColor(others.map((subject) => subject.color))
    const subject = createSubject(scheduleId, checked.value, color, now)
    await saveSubject(subject)
    return { ok: true, subject }
  })
}

export async function updateSubject(
  id: string,
  input: ScheduleSubjectInput,
  now: number = Date.now(),
): Promise<SubjectResult> {
  return db.transaction('rw', db.scheduleSubjects, async () => {
    const subject = await getSubject(id)
    if (!subject || subject.deletedAt !== null) return { ok: false, reason: 'not-found' }
    const checked = validateSubject(input)
    if (!checked.ok) return { ok: false, reason: checked.problem }
    // It does not clash with itself.
    const others = (await listSubjects(subject.scheduleId)).filter((other) => other.id !== id)
    const clashes = findClashes(checked.value, others)
    if (clashes.length > 0) return { ok: false, reason: 'clash', clashes }
    const changed = changeSubject(subject, checked.value, input.color, now)
    await saveSubject(changed)
    return { ok: true, subject: changed }
  })
}

export async function deleteSubject(id: string, now: number = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.scheduleSubjects, async () => {
    const subject = await getSubject(id)
    if (!subject || subject.deletedAt !== null) return false
    await saveSubject(markSubjectDeleted(subject, now))
    return true
  })
}
