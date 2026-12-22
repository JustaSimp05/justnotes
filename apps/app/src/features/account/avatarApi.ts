import type { SupabaseClient } from '@supabase/supabase-js'
import type { AccountError } from './types'

const BUCKET = 'avatars'
// The key, in the metadata of the user, that says which picture is the current one. It changes
// with every new picture, so the other devices know they have to read it again.
export const VERSION_KEY = 'avatar_version'

export type AvatarUser = { id: string; version: number | null }

export type AvatarResult = { ok: true } | { ok: false; reason: AccountError }

// The calls about profile pictures. The store only knows this, so tests can use a fake one.
export type AvatarApi = {
  onUser: (listener: (user: AvatarUser | null) => void) => () => void
  upload: (userId: string, picture: Blob) => Promise<AvatarResult>
  download: (userId: string) => Promise<Blob | null>
  remove: (userId: string) => Promise<AvatarResult>
  // null says there is no picture.
  setVersion: (version: number | null) => Promise<AvatarResult>
}

export function versionFromMetadata(metadata: unknown): number | null {
  if (typeof metadata !== 'object' || metadata === null) return null
  const value = (metadata as Record<string, unknown>)[VERSION_KEY]
  return typeof value === 'number' ? value : null
}

const pathOf = (userId: string) => `${userId}/avatar.jpg`

// The storage reports the status in its errors. Without one, the request did not get an answer.
function failure(error: object): AvatarResult {
  return { ok: false, reason: 'status' in error && error.status ? 'unknown' : 'offline' }
}

export function createAvatarApi(client: Pick<SupabaseClient, 'auth' | 'storage'>): AvatarApi {
  return {
    onUser(listener) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        // Without internet the first event can come empty: that is not a sign out.
        if (!session && event !== 'SIGNED_OUT') return
        const user = session
          ? { id: session.user.id, version: versionFromMetadata(session.user.user_metadata) }
          : null
        // Supabase does not allow calling it again from inside this function.
        setTimeout(() => listener(user), 0)
      })
      return () => data.subscription.unsubscribe()
    },

    async upload(userId, picture) {
      const { error } = await client.storage
        .from(BUCKET)
        .upload(pathOf(userId), picture, { upsert: true, contentType: 'image/jpeg' })
      return error ? failure(error) : { ok: true }
    },

    async download(userId) {
      const { data, error } = await client.storage.from(BUCKET).download(pathOf(userId))
      return error ? null : data
    },

    async remove(userId) {
      const { error } = await client.storage.from(BUCKET).remove([pathOf(userId)])
      return error ? failure(error) : { ok: true }
    },

    async setVersion(version) {
      const { error } = await client.auth.updateUser({ data: { [VERSION_KEY]: version } })
      return error ? failure(error) : { ok: true }
    },
  }
}
