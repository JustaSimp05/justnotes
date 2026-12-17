import { db } from '../notes/db'
import { moveNote } from '../notes/note'
import { getNote, saveNote } from '../notes/storage'
import { createFolder } from './folder'
import { getFolder, saveFolder } from './storage'
import type { Folder } from './types'

const MAX_NAME_LENGTH = 40

// The name suggested for a folder made from a note: its title, or a fallback when it has none.
export function suggestFolderName(title: string, fallback: string): string {
  const clean = title.trim()
  if (clean === '') return fallback
  return Array.from(clean).slice(0, MAX_NAME_LENGTH).join('')
}

export type GroupResult = {
  folder: Folder
  // true when a new folder was made, false when the note joined an existing one.
  created: boolean
}

// Drops the source note on the target note: they end up together in a folder.
export async function groupNotesIntoFolder(
  sourceId: string,
  targetId: string,
  fallbackName: string,
  now: number = Date.now(),
): Promise<GroupResult | undefined> {
  if (sourceId === targetId) return undefined

  return db.transaction('rw', db.notes, db.folders, db.pending, async () => {
    const source = await getNote(sourceId)
    const target = await getNote(targetId)
    if (!source || !target || source.deletedAt !== null || target.deletedAt !== null) {
      return undefined
    }

    // The target is already in a folder: the source joins it.
    const targetFolder = target.folderId === null ? undefined : await getFolder(target.folderId)
    if (targetFolder && targetFolder.deletedAt === null) {
      if (source.folderId !== targetFolder.id) {
        await saveNote(moveNote(source, targetFolder.id, now))
      }
      return { folder: targetFolder, created: false }
    }

    // Otherwise a new folder takes both notes.
    const folder = createFolder({ name: suggestFolderName(target.title, fallbackName) }, now)
    await saveFolder(folder)
    await saveNote(moveNote(source, folder.id, now))
    await saveNote(moveNote(target, folder.id, now))
    return { folder, created: true }
  })
}
