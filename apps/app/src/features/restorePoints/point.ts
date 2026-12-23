import type {
  RestorePoint,
  RestorePointCounts,
  RestorePointData,
  RestorePointReason,
} from './types'

// How many safety copies (the ones made before an import, a deletion for good or a restore) are
// kept, apart from the automatic ones, so a busy day does not push them out.
export const SAFETY_POINTS_KEPT = 3

type Stamped = { updatedAt: number; deletedAt: number | null }

function newest(items: readonly Stamped[]): number {
  let latest = 0
  for (const item of items) {
    latest = Math.max(latest, item.updatedAt, item.deletedAt ?? 0)
  }
  return latest
}

// Changes when anything is added, edited, deleted or restored, and stays the same otherwise.
export function dataStamp(data: RestorePointData): string {
  const groups: readonly (readonly Stamped[])[] = [
    data.notes,
    data.folders,
    data.tags,
    data.schedules,
    data.scheduleSubjects,
    // Only when there are any, so the stamps of older points stay the same.
    ...(data.noteSubjects?.length ? [data.noteSubjects] : []),
  ]
  return groups.map((group) => `${group.length}:${newest(group)}`).join('|')
}

export function isEmptyData(data: RestorePointData): boolean {
  return (
    data.notes.length === 0 &&
    data.folders.length === 0 &&
    data.tags.length === 0 &&
    data.schedules.length === 0 &&
    data.scheduleSubjects.length === 0
  )
}

function alive(items: readonly Stamped[]): number {
  return items.filter((item) => item.deletedAt === null).length
}

export function countsOf(data: RestorePointData): RestorePointCounts {
  return {
    notes: alive(data.notes),
    folders: alive(data.folders),
    tags: alive(data.tags),
    schedules: alive(data.schedules),
    subjects: alive(data.scheduleSubjects),
  }
}

export function buildPoint(
  data: RestorePointData,
  reason: RestorePointReason,
  now: number,
  id: string,
): RestorePoint {
  return { id, createdAt: now, reason, stamp: dataStamp(data), counts: countsOf(data), data }
}

// The points that are no longer needed: the automatic ones beyond `keep`, and the safety ones
// beyond SAFETY_POINTS_KEPT. The newest are the ones kept.
export function pointsToForget(
  points: readonly Pick<RestorePoint, 'id' | 'createdAt' | 'reason'>[],
  keep: number,
): string[] {
  const byNewest = [...points].sort(
    (a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  )
  const forget: string[] = []
  let automatic = 0
  let safety = 0
  for (const point of byNewest) {
    if (point.reason === 'automatic') {
      automatic += 1
      if (automatic > Math.max(1, keep)) forget.push(point.id)
    } else {
      safety += 1
      if (safety > SAFETY_POINTS_KEPT) forget.push(point.id)
    }
  }
  return forget
}
