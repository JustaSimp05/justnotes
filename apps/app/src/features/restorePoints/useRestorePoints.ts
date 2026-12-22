import { useLiveQuery } from 'dexie-react-hooks'
import { listRestorePoints } from './operations'
import type { RestorePoint } from './types'

// What the list needs of each point, without the notes it holds.
export type RestorePointRow = Pick<RestorePoint, 'id' | 'createdAt' | 'reason' | 'counts'>

// The restore points, the newest first. Undefined while they are being read.
export function useRestorePoints(): RestorePointRow[] | undefined {
  return useLiveQuery(async () =>
    (await listRestorePoints()).map(({ id, createdAt, reason, counts }) => ({
      id,
      createdAt,
      reason,
      counts,
    })),
  )
}
