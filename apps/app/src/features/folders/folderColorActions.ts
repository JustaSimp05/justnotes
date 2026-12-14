import { FOLDER_COLORS } from './folderStyle'
import { getFolder, saveFolder } from './storage'
import type { Folder } from './types'

export async function changeFolderColor(
  id: string,
  color: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  if (!FOLDER_COLORS.some((option) => option.key === color)) return undefined
  const folder = await getFolder(id)
  if (!folder || folder.deletedAt !== null) return undefined
  const updated = { ...folder, color, updatedAt: now }
  await saveFolder(updated)
  return updated
}
