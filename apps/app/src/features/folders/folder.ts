import type { Folder, FolderInput } from './types'

export function createFolder(
  input: FolderInput = {},
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): Folder {
  return {
    id,
    name: input.name ?? '',
    parentId: input.parentId ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
}

export function renameFolder(folder: Folder, name: string, now: number = Date.now()): Folder {
  return { ...folder, name, updatedAt: now }
}

export function markFolderDeleted(folder: Folder, now: number = Date.now()): Folder {
  return { ...folder, deletedAt: now, updatedAt: now }
}

export function moveFolder(
  folder: Folder,
  parentId: string | null,
  now: number = Date.now(),
): Folder {
  return { ...folder, parentId, updatedAt: now }
}
