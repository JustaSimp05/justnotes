import type { Folder } from '../folders/types'
import { db } from '../notes/db'
import type { RestorePoint, RestorePointData } from './types'

export async function savePoint(point: RestorePoint): Promise<void> {
  await db.restorePoints.put(point)
}

export async function getPoint(id: string): Promise<RestorePoint | undefined> {
  return db.restorePoints.get(id)
}

// The newest first.
export async function listPoints(): Promise<RestorePoint[]> {
  return db.restorePoints.orderBy('createdAt').reverse().toArray()
}

export async function forgetPoints(ids: readonly string[]): Promise<void> {
  await db.restorePoints.bulkDelete([...ids])
}

// Everything on the device, deleted things included, except what hangs from the folders in
// `hiddenFolderIds` (the locked ones).
export async function readPointData(
  hiddenFolderIds: ReadonlySet<string>,
): Promise<RestorePointData> {
  const [notes, folders, tags, schedules, scheduleSubjects, noteSubjects] = await Promise.all([
    db.notes.toArray(),
    db.folders.toArray(),
    db.tags.toArray(),
    db.schedules.toArray(),
    db.scheduleSubjects.toArray(),
    db.noteSubjects.toArray(),
  ])
  const shown = notes.filter(
    (note) => note.folderId === null || !hiddenFolderIds.has(note.folderId),
  )
  const shownIds = new Set(shown.map((note) => note.id))
  return {
    notes: shown,
    folders: folders.filter((folder) => !hiddenFolderIds.has(folder.id)),
    tags,
    schedules,
    scheduleSubjects,
    noteSubjects: noteSubjects.filter((link) => shownIds.has(link.noteId)),
  }
}

// Every folder, deleted ones included: a locked folder hides what hangs from it even in the trash.
export async function listAllFolders(): Promise<Folder[]> {
  return db.folders.toArray()
}
