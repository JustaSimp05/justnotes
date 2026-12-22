import { db } from '../notes/db'
import { restoreNote } from '../notes/operations'
import { recordChange } from '../sync/pending'
import { buildPoint, isEmptyData, pointsToForget } from './point'
import { planRestore } from './restore'
import type { PlanOptions, RestoreSummary } from './restore'
import { forgetPoints, getPoint, listPoints, readPointData, savePoint } from './storage'
import type { RestorePoint, RestorePointReason } from './types'

export type MakePointOptions = {
  now?: number
  id?: string
  // How many automatic points to keep.
  keep: number
}

// Makes a restore point of what is on the device and forgets the ones that are no longer needed.
// An automatic point is not made when nothing changed since the last one, or when there is
// nothing at all; the safety ones always are. Returns the point, or null when none was made.
export async function createRestorePoint(
  reason: RestorePointReason,
  hiddenFolderIds: ReadonlySet<string>,
  { now = Date.now(), id = crypto.randomUUID(), keep }: MakePointOptions,
): Promise<RestorePoint | null> {
  const data = await readPointData(hiddenFolderIds)
  const point = buildPoint(data, reason, now, id)
  if (reason === 'automatic') {
    if (isEmptyData(data)) return null
    const [latest] = await listPoints()
    if (latest !== undefined && latest.stamp === point.stamp) return null
  }
  await savePoint(point)
  await forgetPoints(pointsToForget(await listPoints(), keep))
  return point
}

export async function listRestorePoints(): Promise<RestorePoint[]> {
  return listPoints()
}

export async function deleteRestorePoint(id: string): Promise<void> {
  await forgetPoints([id])
}

export type RestoreResult = { summary: RestoreSummary; safetyPointId: string | null }

export type RestoreOptions = Partial<Pick<PlanOptions, 'now' | 'newId'>> &
  Pick<PlanOptions, 'copyTitle'> & { keep: number }

// Brings back from a restore point what was deleted since and the old versions of what was
// edited. Nothing is replaced or deleted, and what comes back is sent to the account like any
// other change. A safety point of the state before is made first, so this can be undone too.
// Returns null when the point does not exist.
export async function restoreFromPoint(
  id: string,
  hiddenFolderIds: ReadonlySet<string>,
  { now = Date.now(), newId = () => crypto.randomUUID(), copyTitle, keep }: RestoreOptions,
): Promise<RestoreResult | null> {
  const point = await getPoint(id)
  if (point === undefined) return null
  const safety = await createRestorePoint('before-restore', hiddenFolderIds, { now, keep })

  const summary = await db.transaction(
    'rw',
    [
      db.notes,
      db.folders,
      db.tags,
      db.images,
      db.schedules,
      db.scheduleSubjects,
      db.noteSubjects,
      db.pending,
    ],
    async () => {
      const plan = planRestore(
        {
          notes: await db.notes.toArray(),
          folders: await db.folders.toArray(),
          tags: await db.tags.toArray(),
          schedules: await db.schedules.toArray(),
          scheduleSubjects: await db.scheduleSubjects.toArray(),
        },
        point,
        { now, newId, copyTitle },
      )
      for (const tag of plan.putTags) {
        await db.tags.put(tag)
        await recordChange('tag', tag.id, now)
      }
      for (const folder of plan.putFolders) {
        await db.folders.put(folder)
        await recordChange('folder', folder.id, now)
      }
      for (const schedule of plan.putSchedules) {
        await db.schedules.put(schedule)
        await recordChange('schedule', schedule.id, now)
      }
      for (const subject of plan.putSubjects) {
        await db.scheduleSubjects.put(subject)
        await recordChange('scheduleSubject', subject.id, now)
      }
      for (const noteId of plan.reviveNotes) await restoreNote(noteId, now)
      for (const note of plan.addNotes) {
        await db.notes.put(note)
        await recordChange('note', note.id, now)
      }
      for (const link of plan.putNoteSubjects) {
        await db.noteSubjects.put(link)
        await recordChange('noteSubject', link.noteId, now)
      }
      return plan.summary
    },
  )
  return { summary, safetyPointId: safety?.id ?? null }
}
