import { createContext } from 'react'
import { createLockStore } from './lockStore'
import type { LockStore } from './lockStore'

let defaultStore: LockStore | undefined

// The lock of the app, created the first time it is needed. It lives as long as the page, so
// closing the app and opening it again starts locked.
export function getDefaultLockStore(): LockStore {
  defaultStore ??= createLockStore(window.localStorage)
  return defaultStore
}

// Lets a part of the app (or a test) use another lock. Without one, the default is used.
export const LockContext = createContext<LockStore | null>(null)
