import { createContext } from 'react'
import { getDefaultAccountStore } from '../account/accountContext'
import { getSupabaseClient } from '../account/client'
import { getDeviceId, getDeviceName } from './device'
import { createSyncEngine } from './engine'
import type { SyncEngine } from './engine'
import { createSupabaseChangeFeed } from './realtime'
import type { ChangeFeed } from './realtime'
import { rpcClientOf } from './rpcClient'
import { createSupabaseRemote } from './supabaseRemote'

let defaultEngine: SyncEngine | undefined

// The sync of the app, created the first time it is needed. Without a service of accounts in the
// build it never does anything.
export function getDefaultSyncEngine(): SyncEngine {
  defaultEngine ??= createSyncEngine({
    account: getDefaultAccountStore(),
    getRemote: () => {
      const client = getSupabaseClient()
      return client ? createSupabaseRemote(rpcClientOf(client)) : null
    },
    getDevice: async () => ({ id: await getDeviceId(), name: await getDeviceName() }),
  })
  return defaultEngine
}

// The feed that says when the account changed somewhere else. null without a service of accounts.
export function getDefaultChangeFeed(): ChangeFeed | null {
  const client = getSupabaseClient()
  return client ? createSupabaseChangeFeed(client) : null
}

// Lets a part of the app (or a test) use another sync. Without one, the default is used.
export const SyncContext = createContext<SyncEngine | null>(null)
