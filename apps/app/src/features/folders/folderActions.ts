import { listNotesInFolder } from '../notes/storage'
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
