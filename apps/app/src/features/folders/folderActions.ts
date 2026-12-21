import { listNotesInFolder } from '../notes/storage'
import { descendantIds } from './folderTree'
import { addFolder, addSubfolder, updateFolderName } from './operations'
import { listFolders } from './storage'
import type { Folder } from './types'

export type FolderActionResult =
  { ok: true; folder: Folder } | { ok: false; reason: 'empty-name' | 'not-found' }

export type FolderContents = { notes: number; subfolders: number }

export function cleanFolderName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export async function createFolderNamed(
  name: string,
  parentId: string | null = null,
): Promise<FolderActionResult> {
  const cleaned = cleanFolderName(name)
  if (cleaned === '') return { ok: false, reason: 'empty-name' }
  const folder =
    parentId === null
      ? await addFolder({ name: cleaned })
      : await addSubfolder(parentId, { name: cleaned })
  return folder ? { ok: true, folder } : { ok: false, reason: 'not-found' }
}

export async function renameFolderNamed(id: string, name: string): Promise<FolderActionResult> {
  const cleaned = cleanFolderName(name)
  if (cleaned === '') return { ok: false, reason: 'empty-name' }
  const folder = await updateFolderName(id, cleaned)
  return folder ? { ok: true, folder } : { ok: false, reason: 'not-found' }
}

export async function countFolderContents(folderId: string): Promise<FolderContents> {
  const notes = await listNotesInFolder(folderId)
  const folders = await listFolders()
  return {
    notes: notes.length,
    subfolders: folders.filter((folder) => folder.parentId === folderId).length,
  }
}

// What is inside a folder at any depth: the notes (not in the trash), the folders in it, and
// their ids, so the user can be told what deleting all of it would take.
export type FolderTreeContents = { notes: number; folders: number; folderIds: string[] }

export async function countFolderTree(folderId: string): Promise<FolderTreeContents> {
  const folders = await listFolders()
  const inside = descendantIds(folders, folderId)
  let notes = (await listNotesInFolder(folderId)).length
  for (const id of inside) notes += (await listNotesInFolder(id)).length
  return { notes, folders: inside.length, folderIds: inside }
}
