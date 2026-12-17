import { db } from '../notes/db'
import { moveNote } from '../notes/note'
import { listNotesInFolder, saveNote } from '../notes/storage'
import { createFolder, markFolderDeleted, moveFolder, renameFolder } from './folder'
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
