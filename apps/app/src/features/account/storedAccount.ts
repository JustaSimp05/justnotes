import { nameFromMetadata } from './profile'

// The user that is in, read from what Supabase saved on this device. It needs no internet, so
// the app knows who the user is as soon as it opens, also offline.

export const ACCOUNT_STORAGE_KEY = 'justnotes.account'

export type AccountStorage = Pick<Storage, 'getItem'>

type StoredUser = { id?: unknown; email?: unknown; user_metadata?: unknown }

function readStoredUser(storage: AccountStorage): StoredUser | null {
  try {
    const raw = storage.getItem(ACCOUNT_STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as { user?: StoredUser } | null
    return session?.user ?? null
  } catch {
    return null
  }
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

export function readStoredEmail(storage: AccountStorage): string | null {
  return text(readStoredUser(storage)?.email)
}

// The id of the account. Unlike the email, it never changes.
export function readStoredUserId(storage: AccountStorage): string | null {
  return text(readStoredUser(storage)?.id)
}

export function readStoredName(storage: AccountStorage): string | null {
  return nameFromMetadata(readStoredUser(storage)?.user_metadata)
}
