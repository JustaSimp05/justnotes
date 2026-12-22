import { createContext } from 'react'
import { getSupabaseClient } from './client'
import { createDeletionApi } from './deletionApi'
import type { DeletionApi } from './deletionApi'

// The calls of the app, or null when it has no service of accounts.
export function getDefaultDeletionApi(): DeletionApi | null {
  const client = getSupabaseClient()
  return client ? createDeletionApi(client) : null
}

// Lets a test use a fake service. Without one, the default is used.
export const DeletionContext = createContext<DeletionApi | null>(null)
