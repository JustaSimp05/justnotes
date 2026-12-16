import { useContext, useSyncExternalStore } from 'react'
import type { FolderLockSnapshot, FolderLockStore } from './folderLockStore'
import { FolderLockContext, getDefaultFolderLockStore } from './lockContext'

export function useFolderLocks(): { snapshot: FolderLockSnapshot; store: FolderLockStore } {
  const store = useContext(FolderLockContext) ?? getDefaultFolderLockStore()
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { snapshot, store }
}
