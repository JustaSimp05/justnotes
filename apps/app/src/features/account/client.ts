import { createClient } from '@supabase/supabase-js'
import type { AccountConfig } from './config'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'
import { createSupabaseApi } from './supabaseApi'
import type { AccountApi } from './types'

// The connection to the accounts. The session is saved on the device and renewed by itself when
// there is internet. The links of the emails are not used (the user types a code), so the page
// address is not read for a session.
export function createAccountApi(config: AccountConfig, storage: Storage): AccountApi {
  const client = createClient(config.url, config.anonKey, {
    auth: {
      storage,
      storageKey: ACCOUNT_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  })
  return createSupabaseApi(client.auth)
}
