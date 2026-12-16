// The user that is in, read from what Supabase saved on this device. It needs no internet, so
// the app knows who the user is as soon as it opens, also offline.

export const ACCOUNT_STORAGE_KEY = 'justnotes.account'

export type AccountStorage = Pick<Storage, 'getItem'>

export function readStoredEmail(storage: AccountStorage): string | null {
  try {
    const raw = storage.getItem(ACCOUNT_STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as { user?: { email?: unknown } } | null
    const email = session?.user?.email
    return typeof email === 'string' && email !== '' ? email : null
  } catch {
    return null
  }
}
