import { useContext, useEffect } from 'react'
import { AccountContext, getDefaultAccountStore } from '../account/accountContext'
import { startAutoSync } from './autoSync'
import { getDefaultSyncEngine, SyncContext } from './syncContext'

// Keeps the sync running while the app is open. It shows nothing.
export function SyncRunner() {
  const account = useContext(AccountContext) ?? getDefaultAccountStore()
  const engine = useContext(SyncContext) ?? getDefaultSyncEngine()

  useEffect(() => {
    // Without a service of accounts there is nothing to keep in step.
    if (account.getSnapshot().status === 'unavailable') return
    return startAutoSync(engine, { account })
  }, [account, engine])

  return null
}
