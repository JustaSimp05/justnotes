import { APP_VERSION } from '../../appVersion'
import { checkForUpdate } from './release'
import type { AppRelease, UpdateCheck } from './release'

export type UpdateState = {
  checking: boolean
  // What the last check found. Null before the first one finishes.
  result: UpdateCheck | null
  // The version whose bar the user closed. It stays closed until a newer one comes.
  dismissed: string | null
  // Whether the window with what is new is open.
  dialogOpen: boolean
}

export type UpdateStore = {
  getSnapshot: () => UpdateState
  subscribe: (listener: () => void) => () => void
  refresh: () => Promise<void>
  dismiss: () => void
  openDialog: () => void
  closeDialog: () => void
}

// What the app knows about a newer version: it asks for it, and keeps the answer. A check that
// cannot reach the server never throws away what an earlier one found.
export function createUpdateStore(
  currentVersion: string,
  check: (version: string) => Promise<UpdateCheck> = checkForUpdate,
): UpdateStore {
  let state: UpdateState = { checking: false, result: null, dismissed: null, dialogOpen: false }
  const listeners = new Set<() => void>()
  let running: Promise<void> | null = null

  function set(patch: Partial<UpdateState>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    refresh() {
      if (running) return running
      set({ checking: true })
      running = check(currentVersion)
        .then((result) => {
          const keep = result.status === 'unavailable' && state.result?.status === 'available'
          set({ checking: false, result: keep ? state.result : result })
        })
        .finally(() => {
          running = null
        })
      return running
    },
    dismiss() {
      if (state.result?.status === 'available') set({ dismissed: state.result.release.version })
    },
    openDialog: () => set({ dialogOpen: true }),
    closeDialog: () => set({ dialogOpen: false }),
  }
}

export const updateStore = createUpdateStore(APP_VERSION)

// The newer version, when there is one.
export function availableRelease(state: UpdateState): AppRelease | null {
  return state.result?.status === 'available' ? state.result.release : null
}
