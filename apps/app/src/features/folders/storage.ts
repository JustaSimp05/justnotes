import { db } from '../notes/db'
import type { Folder } from './types'

export async function saveFolder(folder: Folder): Promise<void> {
  await db.folders.put(folder)
}

export async function getFolder(id: string): Promise<Folder | undefined> {
  return db.folders.get(id)
}

export async function listFolders(): Promise<Folder[]> {
  const folders = await db.folders.toArray()
  return folders
    .filter((folder) => folder.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}
