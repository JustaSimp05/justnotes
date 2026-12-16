import { readFolderLocks, writeFolderLocks } from './folderLockStorage'
import type { FolderLocks } from './folderLockStorage'
import type { LockConfig, LockStorage } from './lockStorage'
import type { CheckResult } from './lockStore'
import { NO_ATTEMPTS, registerFailure, remainingWait } from './lockout'
import { createPinRecord, isValidPin, verifyPin } from './pin'

export type FolderLockSnapshot = {
  // The PIN of each folder that has one.
  locks: FolderLocks
  // The folders whose PIN was already given since the app was opened. It is only in memory, so
  // closing the app and opening it again locks them again.
  unlocked: ReadonlySet<string>
}

export type FolderLockStore = {
  // The same object until something changes, as React needs.
  getSnapshot: () => FolderLockSnapshot
  subscribe: (listener: () => void) => () => void
  // The time, from the same clock as the waits.
  now: () => number
  // Gives the PIN of a folder. A right one opens it for as long as the app stays open.
  unlock: (folderId: string, pin: string) => Promise<CheckResult>
  // Opens a folder for someone the device has already recognised (the fingerprint). Like in the
  // app, it is not a try with a PIN: it does not count and the waits do not stop it.
  openWithDevice: (folderId: string) => void
  // Puts a PIN on a folder. The user is in, so the folder stays open.
  setPin: (folderId: string, pin: string) => Promise<void>
  // Changes the PIN of a folder. It needs the current one.
  changePin: (folderId: string, current: string, next: string) => Promise<CheckResult>
  // Takes the PIN off a folder. It needs the current one.
  removePin: (folderId: string, current: string) => Promise<CheckResult>
  // Locks an open folder again, without closing the app.
  lockNow: (folderId: string) => void
  // Forgets the PIN of a folder that does not exist any more.
  forget: (folderId: string) => void
}

type StoreOptions = {
  now?: () => number
  // The work of the hash. Tests lower it to go fast.
  iterations?: number
}

export function createFolderLockStore(
  storage: LockStorage,
  { now = Date.now, iterations }: StoreOptions = {},
): FolderLockStore {
  let snapshot: FolderLockSnapshot = { locks: readFolderLocks(storage), unlocked: new Set() }
  const listeners = new Set<() => void>()

  function update(next: FolderLockSnapshot) {
    snapshot = next
    listeners.forEach((listener) => listener())
  }

  function persist(locks: FolderLocks) {
    try {
      writeFolderLocks(storage, locks)
    } catch {
      // It still works until the app is closed.
    }
  }

  function withLock(folderId: string, config: LockConfig): FolderLocks {
    return { ...snapshot.locks, [folderId]: config }
  }

  function withoutLock(folderId: string): FolderLocks {
    const rest = { ...snapshot.locks }
    delete rest[folderId]
    return rest
  }

  function saveAttempts(folderId: string, config: LockConfig) {
    const locks = withLock(folderId, config)
    persist(locks)
    update({ ...snapshot, locks })
  }

  // Counts the failures and the waits of one folder, as for the app. Opening, changing and
  // removing all go through it, so none of them is a way around the waits.
  async function check(folderId: string, pin: string): Promise<CheckResult> {
    const config = snapshot.locks[folderId]
    if (config === undefined) return { ok: true }
    const wait = remainingWait(config.attempts, now())
    if (wait > 0) return { ok: false, reason: 'waiting', retryInMs: wait }
    // Something that cannot be a PIN is wrong, but it is not a try: nobody guesses with it.
    if (!isValidPin(pin)) return { ok: false, reason: 'wrong' }
    const matches = await verifyPin(pin, config.pin)
    const latest = snapshot.locks[folderId]
    if (latest === undefined) return { ok: true }
    if (matches) {
      if (latest.attempts.failures > 0 || latest.attempts.lockedUntil > 0) {
        saveAttempts(folderId, { ...latest, attempts: NO_ATTEMPTS })
      }
      return { ok: true }
    }
    saveAttempts(folderId, { ...latest, attempts: registerFailure(latest.attempts, now()) })
    return { ok: false, reason: 'wrong' }
  }

  async function setPin(folderId: string, pin: string) {
    const record = await createPinRecord(pin, { iterations })
    const locks = withLock(folderId, { pin: record, attempts: NO_ATTEMPTS })
    persist(locks)
    update({ locks, unlocked: new Set(snapshot.unlocked).add(folderId) })
  }

  function open(folderId: string) {
    update({ ...snapshot, unlocked: new Set(snapshot.unlocked).add(folderId) })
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
    async unlock(folderId, pin) {
      const result = await check(folderId, pin)
      if (result.ok) open(folderId)
      return result
    },
    openWithDevice(folderId) {
      if (snapshot.locks[folderId] !== undefined) open(folderId)
    },
    setPin,
    async changePin(folderId, current, next) {
      const result = await check(folderId, current)
      if (!result.ok) return result
      await setPin(folderId, next)
      return result
    },
    async removePin(folderId, current) {
      const result = await check(folderId, current)
      if (!result.ok) return result
      const locks = withoutLock(folderId)
      persist(locks)
      update({ ...snapshot, locks })
      return result
    },
    lockNow(folderId) {
      if (!snapshot.unlocked.has(folderId)) return
      const unlocked = new Set(snapshot.unlocked)
      unlocked.delete(folderId)
      update({ ...snapshot, unlocked })
    },
    forget(folderId) {
      if (snapshot.locks[folderId] === undefined) return
      const locks = withoutLock(folderId)
      persist(locks)
      update({ ...snapshot, locks })
    },
  }
}
