import { useContext, useSyncExternalStore } from 'react'
import { AccountContext, getDefaultAccountStore } from './accountContext'
import type { AccountSnapshot, AccountStore } from './accountStore'

export function useAccount(): { snapshot: AccountSnapshot; store: AccountStore } {
  const store = useContext(AccountContext) ?? getDefaultAccountStore()
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { snapshot, store }
}
