import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../notes/db'
import { listSchedules } from '../schedules/storage'
import { groupSubjects } from './subjectGroups'
import type { SubjectGroup } from './subjectGroups'

// The subjects of every schedule. Undefined while they are being read.
export function useSubjectGroups(): SubjectGroup[] | undefined {
  return useLiveQuery(async () =>
    groupSubjects(await listSchedules(), await db.scheduleSubjects.orderBy('updatedAt').toArray()),
  )
}
