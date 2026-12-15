import { NO_ATTEMPTS } from './lockout'
import type { Attempts } from './lockout'
import type { PinRecord } from './pin'

// What the lock keeps on the device. It has its own key and it is not part of the settings: the
// settings are meant to travel with the account to every device, and a PIN belongs to one device.
export const LOCK_STORAGE_KEY = 'justnotes.lock'

export type LockConfig = {
  pin: PinRecord
  // The wrong PINs in a row and the wait they caused. Kept here, so closing the app does not
  // clear a wait.
  attempts: Attempts
}

export type LockStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPinRecord(value: unknown): value is PinRecord {
  return (
    isRecord(value) &&
    typeof value.salt === 'string' &&
    typeof value.hash === 'string' &&
    typeof value.iterations === 'number' &&
    Number.isInteger(value.iterations) &&
    value.iterations > 0
  )
}

// A broken or missing record of attempts is no attempts: it never makes the app harder to open.
function readAttempts(value: unknown): Attempts {
  if (!isRecord(value)) return NO_ATTEMPTS
  const { failures, lockedUntil } = value
  if (
    typeof failures !== 'number' ||
    !Number.isInteger(failures) ||
    failures < 0 ||
    typeof lockedUntil !== 'number' ||
    !Number.isFinite(lockedUntil) ||
    lockedUntil < 0
  ) {
    return NO_ATTEMPTS
  }
  return { failures, lockedUntil }
}

// A PIN with its attempts from something that was saved, or null when it is not one.
export function parseLockConfig(raw: unknown): LockConfig | null {
  if (!isRecord(raw) || !isPinRecord(raw.pin)) return null
  return {
    pin: { salt: raw.pin.salt, hash: raw.pin.hash, iterations: raw.pin.iterations },
    attempts: readAttempts(raw.attempts),
  }
}

// What was saved, or null when there is no PIN. Anything broken counts as no PIN, never an error:
// a lock that cannot be read must not stop the user from opening their notes.
export function readLock(storage: LockStorage): LockConfig | null {
  let raw: unknown
  try {
    const text = storage.getItem(LOCK_STORAGE_KEY)
    if (text === null) return null
    raw = JSON.parse(text)
  } catch {
    return null
  }
  return parseLockConfig(raw)
}

export function writeLock(storage: LockStorage, config: LockConfig): void {
  storage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config))
}

// Removes the PIN: the app is not locked any more.
export function clearLock(storage: LockStorage): void {
  storage.removeItem(LOCK_STORAGE_KEY)
}
