import type { ReactNode } from 'react'
import { LockContext } from './lockContext'
import type { LockStore } from './lockStore'

// Gives the components another lock, for example one with a PIN already set in tests.
export function LockProvider({ store, children }: { store: LockStore; children: ReactNode }) {
  return <LockContext.Provider value={store}>{children}</LockContext.Provider>
}
