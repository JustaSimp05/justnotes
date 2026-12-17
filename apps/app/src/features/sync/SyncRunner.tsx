import { useContext, useEffect } from 'react'
import { AccountContext, getDefaultAccountStore } from '../account/accountContext'
import { startAutoSync } from './autoSync'
import { startRealtime } from './realtime'
import type { ChangeFeed } from './realtime'
import { getDefaultChangeFeed, getDefaultSyncEngine, SyncContext } from './syncContext'

// Keeps the sync running while the app is open. It shows nothing.
export function SyncRunner({ feed }: { feed?: ChangeFeed | null } = {}) {
  const account = useContext(AccountContext) ?? getDefaultAccountStore()
  const engine = useContext(SyncContext) ?? getDefaultSyncEngine()

  useEffect(() => {
    // Without a service of accounts there is nothing to keep in step.
    if (account.getSnapshot().status === 'unavailable') return
    const stopAuto = startAutoSync(engine, { account })
    // Changes made on another device arrive at once; without a feed only the timer is used.
    const changes = feed === undefined ? getDefaultChangeFeed() : feed
    const stopRealtime = changes ? startRealtime(engine, { account, feed: changes }) : null
    return () => {
      stopAuto()
      stopRealtime?.()
    }
  }, [account, engine, feed])

  return null
}
