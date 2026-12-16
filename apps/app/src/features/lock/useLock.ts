import { useContext, useSyncExternalStore } from 'react'
import { getDefaultLockStore, LockContext } from './lockContext'
import type { LockSnapshot, LockStore } from './lockStore'

export function useLock(): { snapshot: LockSnapshot; store: LockStore } {
  const store = useContext(LockContext) ?? getDefaultLockStore()
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { snapshot, store }
}
