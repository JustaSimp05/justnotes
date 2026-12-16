import { createContext } from 'react'
import { createAccountStore } from './accountStore'
import type { AccountStore } from './accountStore'
import { createAccountApi } from './client'
import { readAccountConfig } from './config'

let defaultStore: AccountStore | undefined

// The account of the app, created the first time it is needed. If the build has no service of
// accounts (no address and key in the environment), the app works without accounts.
export function getDefaultAccountStore(): AccountStore {
  if (defaultStore === undefined) {
    const config = readAccountConfig(import.meta.env)
    defaultStore = createAccountStore(
      config ? createAccountApi(config, window.localStorage) : null,
      window.localStorage,
    )
  }
  return defaultStore
}

// Lets a part of the app (or a test) use another account. Without one, the default is used.
export const AccountContext = createContext<AccountStore | null>(null)
