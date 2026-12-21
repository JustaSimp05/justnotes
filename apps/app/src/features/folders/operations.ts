import { db } from '../notes/db'
import { moveNote } from '../notes/note'
import { deleteNote } from '../notes/operations'
import { listNotesInFolder, saveNote } from '../notes/storage'
import { createFolder, markFolderDeleted, moveFolder, renameFolder } from './folder'
import { descendantIds } from './folderTree'
import { getFolder, saveFolder } from './storage'
import type { Folder, FolderInput } from './types'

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
  const renamed = renameFolder(folder, name, now)
  await saveFolder(renamed)
  return renamed
}

export async function deleteFolder(
  id: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  return db.transaction('rw', db.notes, db.folders, db.pending, async () => {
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

export async function addSubfolder(
  parentId: string,
  input: FolderInput = {},
): Promise<Folder | undefined> {
  return db.transaction('rw', db.folders, db.pending, async () => {
    const parent = await getFolder(parentId)
    if (!parent || parent.deletedAt !== null) return undefined
    const folder = { ...createFolder(input), parentId }
    await saveFolder(folder)
    return folder
  })
}

// True when folderId is ancestorId itself or sits somewhere below it.
async function isInsideOrSame(folderId: string, ancestorId: string): Promise<boolean> {
  const seen = new Set<string>()
  let currentId: string | null = folderId
  while (currentId !== null && !seen.has(currentId)) {
    if (currentId === ancestorId) return true
    seen.add(currentId)
    const current: Folder | undefined = await getFolder(currentId)
    currentId = current?.parentId ?? null
  }
  return false
}

export async function moveFolderToParent(
  id: string,
  parentId: string | null,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  return db.transaction('rw', db.folders, db.pending, async () => {
    const folder = await getFolder(id)
    if (!folder || folder.deletedAt !== null) return undefined
    if (folder.parentId === parentId) return folder
    if (parentId !== null) {
      const parent = await getFolder(parentId)
      if (!parent || parent.deletedAt !== null) return undefined
      // A folder cannot go inside itself or inside one of its subfolders.
      if (await isInsideOrSame(parentId, id)) return undefined
    }
    const moved = moveFolder(folder, parentId, now)
    await saveFolder(moved)
    return moved
  })
}

export type DeleteWithContentsResult =
  | { ok: true; notes: number; folders: number; folderIds: string[] }
  // A folder inside is locked: its notes cannot be seen, so they are not deleted.
  | { ok: false; reason: 'locked' | 'not-found' }

// Deletes a folder and everything inside it, at any depth. The notes go to the trash (with their
// pictures), where they can be restored; the folders are deleted. Nothing is deleted if a folder
// inside is locked (`hiddenFolderIds`), because its notes could not be seen by the user.
// Returns how many notes and folders went, the folder itself included in the folders.
export async function deleteFolderWithContents(
  id: string,
  hiddenFolderIds: ReadonlySet<string>,
  now: number = Date.now(),
): Promise<DeleteWithContentsResult> {
  return db.transaction('rw', [db.notes, db.folders, db.images, db.pending], async () => {
    const folder = await getFolder(id)
    if (!folder || folder.deletedAt !== null) return { ok: false, reason: 'not-found' }
    const live = await db.folders.filter((item) => item.deletedAt === null).toArray()
    const inside = descendantIds(live, id)
    if (inside.some((folderId) => hiddenFolderIds.has(folderId))) {
      return { ok: false, reason: 'locked' }
    }

    let notes = 0
    for (const folderId of [id, ...inside]) {
      for (const note of await listNotesInFolder(folderId)) {
        if (await deleteNote(note.id, now)) notes += 1
      }
    }
    for (const folderId of inside) {
      const child = await getFolder(folderId)
      if (child) await saveFolder(markFolderDeleted(child, now))
    }
    await saveFolder(markFolderDeleted(folder, now))
    return { ok: true, notes, folders: inside.length + 1, folderIds: [id, ...inside] }
  })
}
