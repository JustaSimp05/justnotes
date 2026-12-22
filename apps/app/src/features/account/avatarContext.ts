import { createContext } from 'react'
import { createAvatarApi } from './avatarApi'
import { createAvatarStore } from './avatarStore'
import type { AvatarStore } from './avatarStore'
import { getSupabaseClient } from './client'

let defaultStore: AvatarStore | undefined

// The profile picture of the app, created the first time it is needed.
export function getDefaultAvatarStore(): AvatarStore {
  if (defaultStore === undefined) {
    const client = getSupabaseClient()
    defaultStore = createAvatarStore(client ? createAvatarApi(client) : null, window.localStorage)
  }
  return defaultStore
}

// Lets a test use another store. Without one, the default is used.
export const AvatarContext = createContext<AvatarStore | null>(null)
