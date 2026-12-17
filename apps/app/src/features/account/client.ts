import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readAccountConfig } from './config'
import type { AccountConfig } from './config'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'

// The connection to Supabase. The session is saved on the device and renewed by itself when
// there is internet. The links of the emails are not used (the user types a code), so the page
// address is not read for a session.
export function createSupabaseClient(config: AccountConfig, storage: Storage): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: {
      storage,
      storageKey: ACCOUNT_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
}

let shared: SupabaseClient | null | undefined

// The one connection of the app, for the account and for the sync, so both use the same session.
// It is null when the build has no address and key, and then the app works without accounts.
export function getSupabaseClient(): SupabaseClient | null {
  if (shared === undefined) {
    const config = readAccountConfig(import.meta.env)
    shared = config ? createSupabaseClient(config, window.localStorage) : null
  }
  return shared
}
