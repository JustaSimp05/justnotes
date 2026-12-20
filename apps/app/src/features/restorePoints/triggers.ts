import { hiddenFolderIds } from '../lock/folderLocked'
import type { FolderLockSnapshot } from '../lock/folderLockStore'
import type { RestorePointsEvery } from '../settings/settings'
import { createRestorePoint, restoreFromPoint } from './operations'
import type { RestoreOptions, RestoreResult } from './operations'
import { listAllFolders, listPoints } from './storage'
import type { RestorePoint } from './types'

const HOUR = 60 * 60 * 1000

// The time that has to pass since the last automatic point before the next one.
const WAIT_MS: Record<RestorePointsEvery, number> = {
  open: 0,
  day: 24 * HOUR,
  week: 7 * 24 * HOUR,
}

// Deleting several notes for good one after another is one action for the user: a safety copy is
// not made again for ten minutes, so those copies do not push out the older ones.
export const DELETE_COPY_GAP_MS = 10 * 60 * 1000

// Whether it is time for an automatic point. `lastAt` is when the last one was made.
export function isDue(every: RestorePointsEvery, lastAt: number | null, now: number): boolean {
  return lastAt === null || now - lastAt >= WAIT_MS[every]
}

export type AutomaticSettings = {
  on: boolean
  keep: number
  every: RestorePointsEvery
}

async function hiddenFor(locks: FolderLockSnapshot): Promise<ReadonlySet<string>> {
  return hiddenFolderIds(await listAllFolders(), locks)
}

// Makes the automatic point when the user wants them, it is time, and something changed. It never
// throws: a point that could not be made must not get in the way of the app, and the next time
// the app opens it is tried again. Returns the point, or null when none was made.
export async function makeAutomaticPoint(
  settings: AutomaticSettings,
  locks: FolderLockSnapshot,
  now: number = Date.now(),
): Promise<RestorePoint | null> {
  if (!settings.on) return null
  try {
    const lastAutomatic = (await listPoints()).find((point) => point.reason === 'automatic')
    if (!isDue(settings.every, lastAutomatic?.createdAt ?? null, now)) return null
    return await createRestorePoint('automatic', await hiddenFor(locks), {
      now,
      keep: settings.keep,
    })
  } catch {
    return null
  }
}

// Makes a safety copy right before something that could do harm. It is made even when the
// automatic points are off. It never throws, so what the user asked for still goes on.
export async function makeSafetyPoint(
  reason: 'before-import' | 'before-delete',
  locks: FolderLockSnapshot,
  keep: number,
  now: number = Date.now(),
): Promise<RestorePoint | null> {
  try {
    if (reason === 'before-delete') {
      const recent = (await listPoints()).find((point) => point.reason === 'before-delete')
      if (recent !== undefined && now - recent.createdAt < DELETE_COPY_GAP_MS) return null
    }
    return await createRestorePoint(reason, await hiddenFor(locks), { now, keep })
  } catch {
    return null
  }
}

// Restores a point, taking the locks as the app has them now (what is in a locked folder is not
// in the points, and it is not touched).
export async function restorePointForLocks(
  id: string,
  locks: FolderLockSnapshot,
  options: RestoreOptions,
): Promise<RestoreResult | null> {
  return restoreFromPoint(id, await hiddenFor(locks), options)
}
