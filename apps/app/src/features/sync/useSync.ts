import { useContext, useSyncExternalStore } from 'react'
import { getDefaultSyncEngine, SyncContext } from './syncContext'
import type { SyncEngine, SyncSnapshot } from './engine'

export function useSync(): { snapshot: SyncSnapshot; engine: SyncEngine } {
  const engine = useContext(SyncContext) ?? getDefaultSyncEngine()
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot)
  return { snapshot, engine }
}
