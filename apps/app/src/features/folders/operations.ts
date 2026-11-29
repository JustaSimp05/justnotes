import { createFolder, markFolderDeleted, renameFolder } from './folder'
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
  const updated = renameFolder(folder, name, now)
  await saveFolder(updated)
  return updated
}

export async function deleteFolder(
  id: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  const folder = await getFolder(id)
  if (!folder || folder.deletedAt !== null) return undefined
  const deleted = markFolderDeleted(folder, now)
  await saveFolder(deleted)
  return deleted
}
