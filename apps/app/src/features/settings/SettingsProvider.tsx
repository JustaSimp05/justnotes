import type { ReactNode } from 'react'
import { SettingsContext } from './settingsContext'
import type { SettingsStore } from './settingsStore'

// Gives the components another store, for example an empty one in tests.
export function SettingsProvider({
  store,
  children,
}: {
  store: SettingsStore
  children: ReactNode
}) {
  return <SettingsContext.Provider value={store}>{children}</SettingsContext.Provider>
}
