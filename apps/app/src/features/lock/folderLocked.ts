import type { FolderLockSnapshot } from './folderLockStore'

export type FolderLockState = 'none' | 'locked' | 'unlocked'

type FolderLike = { id: string; parentId: string | null }

// 'none' when the folder has no PIN, 'locked' when it has one that was not given yet, and
// 'unlocked' when it was given since the app was opened.
export function folderLockState(snapshot: FolderLockSnapshot, folderId: string): FolderLockState {
  if (snapshot.locks[folderId] === undefined) return 'none'
  return snapshot.unlocked.has(folderId) ? 'unlocked' : 'locked'
}

// The folders whose notes must not be shown: the locked ones and everything inside them, so a
// folder inside a locked folder is not a way around its PIN.
export function hiddenFolderIds(
  folders: readonly FolderLike[],
  snapshot: FolderLockSnapshot,
): ReadonlySet<string> {
  const byId = new Map(folders.map((folder) => [folder.id, folder]))
  const hidden = new Set<string>()
  for (const folder of folders) {
    const seen = new Set<string>()
    let current: FolderLike | undefined = folder
    while (current !== undefined && !seen.has(current.id)) {
      if (folderLockState(snapshot, current.id) === 'locked') {
        hidden.add(folder.id)
        break
      }
      seen.add(current.id)
      current = current.parentId === null ? undefined : byId.get(current.parentId)
    }
  }
  return hidden
}
