import { parseLockConfig } from './lockStorage'
import type { LockConfig, LockStorage } from './lockStorage'

// What the folders with a PIN keep on the device. Like the PIN of the app, it has its own key and
// it is not part of the settings: it belongs to this device and does not travel with the account.
export const FOLDER_LOCKS_STORAGE_KEY = 'justnotes.folderLocks'

// The PIN of each folder that has one, by the id of the folder.
export type FolderLocks = Readonly<Record<string, LockConfig>>

// What was saved. Anything broken counts as no PIN, never as an error, and one broken entry
// does not take the others with it.
export function readFolderLocks(storage: LockStorage): FolderLocks {
  let raw: unknown
  try {
    const text = storage.getItem(FOLDER_LOCKS_STORAGE_KEY)
    if (text === null) return {}
    raw = JSON.parse(text)
  } catch {
    return {}
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
  const locks: Record<string, LockConfig> = {}
  for (const [folderId, value] of Object.entries(raw)) {
    const config = parseLockConfig(value)
    if (config !== null) locks[folderId] = config
  }
  return locks
}

export function writeFolderLocks(storage: LockStorage, locks: FolderLocks): void {
  if (Object.keys(locks).length === 0) storage.removeItem(FOLDER_LOCKS_STORAGE_KEY)
  else storage.setItem(FOLDER_LOCKS_STORAGE_KEY, JSON.stringify(locks))
}
