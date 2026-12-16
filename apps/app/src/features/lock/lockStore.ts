import { clearLock, readLock, writeLock } from './lockStorage'
import type { LockConfig, LockStorage } from './lockStorage'
import { NO_ATTEMPTS, registerFailure, remainingWait } from './lockout'
import { createPinRecord, isValidPin, verifyPin } from './pin'

export type LockSnapshot = {
  // The PIN of the app, or null when the app has none and so is never locked.
  config: LockConfig | null
  // Whether the PIN was already given since the app was opened. It is only in memory, so
  // closing the app and opening it again asks for the PIN again.
  unlocked: boolean
}

export type CheckResult =
  | { ok: true }
  | { ok: false; reason: 'wrong' }
  // Too many failures: it cannot be tried for this long, in milliseconds.
  | { ok: false; reason: 'waiting'; retryInMs: number }

export type LockStore = {
  // The same object until something changes, as React needs.
  getSnapshot: () => LockSnapshot
  subscribe: (listener: () => void) => () => void
  // The time, from the same clock as the waits.
  now: () => number
  // Gives the PIN to open the app. A right one opens it for as long as the app stays open.
  unlock: (pin: string) => Promise<CheckResult>
  // Opens the app for someone the device has already recognised (the fingerprint). It is not a
  // try with a PIN, so it does not count as one and the waits do not stop it: the system limits
  // the fingerprint on its own.
  openWithDevice: () => void
  // Puts a PIN on the app. The user is in, so the app stays open.
  setPin: (pin: string) => Promise<void>
  // Changes the PIN. It needs the current one.
  changePin: (current: string, next: string) => Promise<CheckResult>
  // Takes the PIN off. It needs the current one.
  removePin: (current: string) => Promise<CheckResult>
}

type StoreOptions = {
  now?: () => number
  // The work of the hash. Tests lower it to go fast.
  iterations?: number
}

export function createLockStore(
  storage: LockStorage,
  { now = Date.now, iterations }: StoreOptions = {},
): LockStore {
  let snapshot: LockSnapshot = { config: readLock(storage), unlocked: false }
  const listeners = new Set<() => void>()

  function update(next: LockSnapshot) {
    snapshot = next
    listeners.forEach((listener) => listener())
  }

  function save(config: LockConfig) {
    try {
      writeLock(storage, config)
    } catch {
      // It still works until the app is closed.
    }
    update({ ...snapshot, config })
  }

  // Counts the failures and the waits. The same check is behind opening the app and behind
  // changing or removing the PIN, so none of them is a way around the waits.
  async function check(pin: string): Promise<CheckResult> {
    const config = snapshot.config
    if (config === null) return { ok: true }
    const wait = remainingWait(config.attempts, now())
    if (wait > 0) return { ok: false, reason: 'waiting', retryInMs: wait }
    // Something that cannot be a PIN is wrong, but it is not a try: nobody guesses with it.
    if (!isValidPin(pin)) return { ok: false, reason: 'wrong' }
    const matches = await verifyPin(pin, config.pin)
    const latest = snapshot.config
    if (latest === null) return { ok: true }
    if (matches) {
      if (latest.attempts.failures > 0 || latest.attempts.lockedUntil > 0) {
        save({ ...latest, attempts: NO_ATTEMPTS })
      }
      return { ok: true }
    }
    save({ ...latest, attempts: registerFailure(latest.attempts, now()) })
    return { ok: false, reason: 'wrong' }
  }

  async function setPin(pin: string) {
    const record = await createPinRecord(pin, { iterations })
    const config: LockConfig = { pin: record, attempts: NO_ATTEMPTS }
    try {
      writeLock(storage, config)
    } catch {
      // It still works until the app is closed.
    }
    update({ config, unlocked: true })
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    now,
    async unlock(pin) {
      const result = await check(pin)
      if (result.ok) update({ ...snapshot, unlocked: true })
      return result
    },
    openWithDevice() {
      if (snapshot.config !== null && !snapshot.unlocked) update({ ...snapshot, unlocked: true })
    },
    setPin,
    async changePin(current, next) {
      const result = await check(current)
      if (!result.ok) return result
      await setPin(next)
      return result
    },
    async removePin(current) {
      const result = await check(current)
      if (!result.ok) return result
      try {
        clearLock(storage)
      } catch {
        // It still works until the app is closed.
      }
      update({ config: null, unlocked: true })
      return result
    },
  }
}
