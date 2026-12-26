import type { SupabaseClient } from '@supabase/supabase-js'
import { mapAuthError } from './errors'
import type { AccountError } from './types'
import { normalizeEmail } from './validate'

export type DeletionResult = { ok: true } | { ok: false; reason: AccountError }

// The calls that delete an account. The rest only knows this, so tests can use a fake one.
export type DeletionApi = {
  checkPassword: (email: string, password: string) => Promise<DeletionResult>
  // Says whether the service can delete accounts, without deleting anything.
  checkReady: () => Promise<DeletionResult>
  removeFiles: (userId: string) => Promise<DeletionResult>
  deleteAccount: () => Promise<DeletionResult>
}

const PAGE = 100

// The storage and the database report a status or a code. Without one there was no answer.
function failure(error: { status?: unknown; code?: unknown }): DeletionResult {
  return { ok: false, reason: error.status || error.code ? 'unknown' : 'offline' }
}

export function createDeletionApi(
  client: Pick<SupabaseClient, 'auth' | 'storage' | 'rpc'>,
): DeletionApi {
  async function call(confirm: boolean): Promise<DeletionResult> {
    const { error } = await client.rpc('delete_own_account', { confirm })
    return error ? failure(error) : { ok: true }
  }

  return {
    async checkPassword(email, password) {
      const { error } = await client.auth.signInWithPassword({
        email: normalizeEmail(email),
        password,
      })
      return error ? { ok: false, reason: mapAuthError(error) } : { ok: true }
    },

    checkReady: () => call(false),

    async removeFiles(userId) {
      const pictures = client.storage.from('note-images')
      // Always the first page: what was on it is gone once removed.
      for (;;) {
        const listed = await pictures.list(userId, { limit: PAGE })
        if (listed.error) return failure(listed.error)
        if (listed.data.length === 0) break
        const removed = await pictures.remove(listed.data.map((file) => `${userId}/${file.name}`))
        if (removed.error) return failure(removed.error)
        // Nothing removed and no error: the permission is missing, and it would never end.
        if (removed.data.length === 0) return { ok: false, reason: 'unknown' }
      }
      // The attached files. A project without their bucket lists nothing, or fails: both are fine.
      const attached = client.storage.from('note-files')
      for (;;) {
        const listed = await attached.list(userId, { limit: PAGE })
        if (listed.error || listed.data.length === 0) break
        const removed = await attached.remove(listed.data.map((file) => `${userId}/${file.name}`))
        if (removed.error) return failure(removed.error)
        if (removed.data.length === 0) return { ok: false, reason: 'unknown' }
      }
      const avatar = await client.storage.from('avatars').remove([`${userId}/avatar.jpg`])
      return avatar.error ? failure(avatar.error) : { ok: true }
    },

    deleteAccount: () => call(true),
  }
}
