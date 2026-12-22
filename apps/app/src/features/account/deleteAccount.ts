import type { SyncStatus } from '../sync/engine'
import type { DeletionApi } from './deletionApi'
import type { AccountError } from './types'

export type DeleteAccountResult = { ok: true } | { ok: false; reason: AccountError | 'sync-failed' }

type Sync = {
  syncNow: () => Promise<void>
  getSnapshot: () => { status: SyncStatus }
}

// After a round with one of these, this device holds what the account holds, or the user chose
// not to mix this device with the account.
const SAFE: readonly SyncStatus[] = ['idle', 'needs-choice', 'declined']

// Deletes the account and everything of it on the server. The notes of this device stay.
export async function deleteAccount({
  api,
  sync,
  email,
  userId,
  password,
  signOut,
}: {
  api: DeletionApi
  sync: Sync
  email: string
  userId: string
  password: string
  signOut: () => Promise<unknown>
}): Promise<DeleteAccountResult> {
  try {
    const entered = await api.checkPassword(email, password)
    if (!entered.ok) return entered
    const ready = await api.checkReady()
    if (!ready.ok) return ready
    // What is only in the account is copied here before the account goes away.
    await sync.syncNow()
    if (!SAFE.includes(sync.getSnapshot().status)) return { ok: false, reason: 'sync-failed' }
    const files = await api.removeFiles(userId)
    if (!files.ok) return files
    const deleted = await api.deleteAccount()
    if (!deleted.ok) return deleted
  } catch {
    return { ok: false, reason: 'offline' }
  }
  await signOut()
  return { ok: true }
}
