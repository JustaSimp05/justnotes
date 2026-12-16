import type { ReactNode } from 'react'
import { AccountContext } from './accountContext'
import type { AccountStore } from './accountStore'

// Gives the components another account, for example one that is already in, in tests.
export function AccountProvider({ store, children }: { store: AccountStore; children: ReactNode }) {
  return <AccountContext.Provider value={store}>{children}</AccountContext.Provider>
}
