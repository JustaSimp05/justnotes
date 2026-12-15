import { createContext } from 'react'
import { createSettingsStore } from './settingsStore'
import type { SettingsStore } from './settingsStore'

let defaultStore: SettingsStore | undefined

// The store of the app, created the first time it is needed.
export function getDefaultStore(): SettingsStore {
  defaultStore ??= createSettingsStore(window.localStorage, { events: window })
  return defaultStore
}

// Lets a part of the app (or a test) use another store. Without one, the default is used.
export const SettingsContext = createContext<SettingsStore | null>(null)
