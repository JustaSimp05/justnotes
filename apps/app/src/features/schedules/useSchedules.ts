import { useLiveQuery } from 'dexie-react-hooks'
import { listSchedules } from './storage'
import type { Schedule } from './types'

// The schedules that are not deleted, the oldest first. Undefined while they are being read.
export function useSchedules(): Schedule[] | undefined {
  return useLiveQuery(() => listSchedules())
}
