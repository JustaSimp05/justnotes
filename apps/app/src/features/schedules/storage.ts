import { db } from '../notes/db'
import type { Schedule, ScheduleSubject } from './types'

// Reads and writes of the tables of the schedules. Nothing else is in this file: the rules are in
// operations.ts.

export async function saveSchedule(schedule: Schedule): Promise<void> {
  await db.schedules.put(schedule)
}

export async function getSchedule(id: string): Promise<Schedule | undefined> {
  return db.schedules.get(id)
}

// The schedules that are not deleted, the oldest first. Two made in the same moment keep a fixed
// order (by id), so the list never jumps.
export async function listSchedules(): Promise<Schedule[]> {
  const all = await db.schedules.toArray()
  return all
    .filter((schedule) => schedule.deletedAt === null)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}

export async function saveSubject(subject: ScheduleSubject): Promise<void> {
  await db.scheduleSubjects.put(subject)
}

export async function getSubject(id: string): Promise<ScheduleSubject | undefined> {
  return db.scheduleSubjects.get(id)
}

// The subjects of a schedule that are not deleted, in order of creation (and by id when two were
// made in the same moment).
export async function listSubjects(scheduleId: string): Promise<ScheduleSubject[]> {
  const all = await db.scheduleSubjects.where('scheduleId').equals(scheduleId).toArray()
  return all
    .filter((subject) => subject.deletedAt === null)
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
}
