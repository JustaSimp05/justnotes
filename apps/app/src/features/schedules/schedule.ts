import type { Schedule } from './types'

export const MAX_SCHEDULE_NAME = 80

// The name of a schedule as it is kept: without spaces at the edges and not too long. Empty when
// there is nothing to name it.
export function cleanScheduleName(name: string): string {
  return name.trim().slice(0, MAX_SCHEDULE_NAME)
}

export function createSchedule(
  name: string,
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): Schedule {
  return { id, name: cleanScheduleName(name), createdAt: now, updatedAt: now, deletedAt: null }
}

export function renameSchedule(
  schedule: Schedule,
  name: string,
  now: number = Date.now(),
): Schedule {
  return { ...schedule, name: cleanScheduleName(name), updatedAt: now }
}

export function markScheduleDeleted(schedule: Schedule, now: number = Date.now()): Schedule {
  return { ...schedule, deletedAt: now, updatedAt: now }
}
