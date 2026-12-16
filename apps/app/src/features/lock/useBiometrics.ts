import { useContext, useEffect, useSyncExternalStore } from 'react'
import type { BiometricSnapshot, BiometricStore } from './biometricStore'
import { BiometricContext, getDefaultBiometricStore } from './lockContext'

// The fingerprint of the device, asking whether it is ready the first time it is used.
export function useBiometrics(): { snapshot: BiometricSnapshot; store: BiometricStore } {
  const store = useContext(BiometricContext) ?? getDefaultBiometricStore()
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => {
    void store.refresh()
  }, [store])
  return { snapshot, store }
}

// Whether the fingerprint can be offered now: the user chose it and the device has it.
export function canUseBiometrics(snapshot: BiometricSnapshot): boolean {
  return snapshot.available && snapshot.enabled
}
