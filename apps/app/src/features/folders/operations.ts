import { createFolder, markFolderDeleted, renameFolder } from './folder'
import { getFolder, saveFolder } from './storage'
import type { Folder, FolderInput } from './types'
import { db } from '../notes/db'
import { moveNote } from '../notes/note'
import { listNotesInFolder, saveNote } from '../notes/storage'

export async function addFolder(input: FolderInput = {}): Promise<Folder> {
  const folder = createFolder(input)
  await saveFolder(folder)
  return folder
}

export async function updateFolderName(
  id: string,
  name: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  const folder = await getFolder(id)
  if (!folder || folder.deletedAt !== null) return undefined
  const updated = renameFolder(folder, name, now)
  await saveFolder(updated)
  return updated
}

export async function deleteFolder(
  id: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  return db.transaction('rw', db.notes, db.folders, async () => {
    const folder = await getFolder(id)
    if (!folder || folder.deletedAt !== null) return undefined

    // Notes and subfolders move up one level, so nothing is lost.
    const notes = await listNotesInFolder(id)
    for (const note of notes) {
      await saveNote(moveNote(note, folder.parentId, now))
    }

    const children = await db.folders
      .filter((item) => item.deletedAt === null && item.parentId === id)
      .toArray()
    for (const child of children) {
      await saveFolder({ ...child, parentId: folder.parentId, updatedAt: now })
    }

    const deleted = markFolderDeleted(folder, now)
    await saveFolder(deleted)
    return deleted
  })
}
