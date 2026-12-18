import { db } from '../notes/db'
import type { ReleaseNotes } from './changelog'
import { registerVersion, sortHistory } from './versionHistory'
import type { VersionEntry } from './versionHistory'

// Writes down the version that is running, the first time it runs on this device.
export async function registerCurrentVersion(
  version: string,
  notes: ReleaseNotes | null,
  now: number = Date.now(),
): Promise<VersionEntry> {
  return db.transaction('rw', db.versionHistory, db.notes, db.folders, async () => {
    const entries = await db.versionHistory.toArray()
    const hasData = (await db.notes.count()) > 0 || (await db.folders.count()) > 0
    const { entry, isNew } = registerVersion(entries, version, notes, now, hasData)
    if (isNew) await db.versionHistory.put(entry)
    return entry
  })
}

// The user saw what was new in that version.
export async function markAnnounced(version: string): Promise<void> {
  await db.versionHistory.update(version, { announced: true })
}

export async function listVersionHistory(): Promise<VersionEntry[]> {
  return sortHistory(await db.versionHistory.toArray())
}
