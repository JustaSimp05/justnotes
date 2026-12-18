import { createContext, useContext, useSyncExternalStore } from 'react'
import { availableRelease, updateStore } from './updateStore'
import type { UpdateState, UpdateStore } from './updateStore'
import type { AppRelease } from './release'

export const UpdateContext = createContext<UpdateStore | null>(null)

export function useUpdate(): {
  store: UpdateStore
  state: UpdateState
  release: AppRelease | null
} {
  const store = useContext(UpdateContext) ?? updateStore
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { store, state, release: availableRelease(state) }
}
