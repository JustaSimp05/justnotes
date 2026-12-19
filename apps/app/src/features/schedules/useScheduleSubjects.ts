import { useLiveQuery } from 'dexie-react-hooks'
import { listSubjects } from './storage'
import type { ScheduleSubject } from './types'

// The subjects of a schedule that are not deleted. Undefined while they are being read.
export function useScheduleSubjects(scheduleId: string): ScheduleSubject[] | undefined {
  return useLiveQuery(() => listSubjects(scheduleId), [scheduleId])
}
