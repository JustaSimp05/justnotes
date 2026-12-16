import { db } from '../notes/db'
import { recordChange } from '../sync/pending'
import type { Folder } from './types'

export async function saveFolder(folder: Folder): Promise<void> {
  await db.transaction('rw', db.folders, db.pending, async () => {
    await db.folders.put(folder)
    await recordChange('folder', folder.id)
  })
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
