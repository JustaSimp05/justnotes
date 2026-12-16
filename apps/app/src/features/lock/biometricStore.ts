import type { Biometrics } from './biometric'
import type { LockStorage } from './lockStorage'

// Whether the user chose to open with the fingerprint. It is a choice of this device, so it has
// its own key and is not part of the settings that travel with the account.
export const BIOMETRIC_STORAGE_KEY = 'justnotes.biometric'

export type BiometricSnapshot = {
  // The device has a fingerprint ready. It starts false until `refresh` finds out.
  available: boolean
  // The user chose the fingerprint. It is only used when it is also available.
  enabled: boolean
}

export type BiometricStore = {
  getSnapshot: () => BiometricSnapshot
  subscribe: (listener: () => void) => () => void
  // Asks the device again whether it has a fingerprint ready.
  refresh: () => Promise<void>
  // Asks the system for the fingerprint. False when it is not on, not available, or not matched.
  prompt: (text: { reason: string; cancel: string }) => Promise<boolean>
  // Turns the choice on or off. Turning it on needs the fingerprint to be given once, so the user
  // knows it works before relying on it. Returns whether it ended up as asked.
  setEnabled: (enabled: boolean, text: { reason: string; cancel: string }) => Promise<boolean>
}

function readEnabled(storage: LockStorage): boolean {
  try {
    return storage.getItem(BIOMETRIC_STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

export function createBiometricStore(storage: LockStorage, biometrics: Biometrics): BiometricStore {
  let snapshot: BiometricSnapshot = { available: false, enabled: readEnabled(storage) }
  const listeners = new Set<() => void>()

  function update(next: BiometricSnapshot) {
    if (next.available === snapshot.available && next.enabled === snapshot.enabled) return
    snapshot = next
    listeners.forEach((listener) => listener())
  }

  function save(enabled: boolean) {
    try {
      if (enabled) storage.setItem(BIOMETRIC_STORAGE_KEY, 'on')
      else storage.removeItem(BIOMETRIC_STORAGE_KEY)
    } catch {
      // It still works until the app is closed.
    }
    update({ ...snapshot, enabled })
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async refresh() {
      update({ ...snapshot, available: await biometrics.isAvailable() })
    },
    async prompt(text) {
      if (!snapshot.available || !snapshot.enabled) return false
      return biometrics.authenticate(text)
    },
    async setEnabled(enabled, text) {
      if (!enabled) {
        save(false)
        return true
      }
      if (!snapshot.available) return false
      if (!(await biometrics.authenticate(text))) return false
      save(true)
      return true
    },
  }
}
