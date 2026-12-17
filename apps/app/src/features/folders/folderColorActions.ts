import { normalizeHex } from '../colors/colors'
import { getFolder, saveFolder } from './storage'
import type { Folder } from './types'

export async function changeFolderColor(
  id: string,
  color: string,
  now: number = Date.now(),
): Promise<Folder | undefined> {
  // Any color is accepted, written as hex, and it is saved in the same way: "#rrggbb".
  const hex = normalizeHex(color)
  if (hex === null) return undefined
  const folder = await getFolder(id)
  if (!folder || folder.deletedAt !== null) return undefined
  const updated = { ...folder, color: hex, updatedAt: now }
  await saveFolder(updated)
  return updated
}
