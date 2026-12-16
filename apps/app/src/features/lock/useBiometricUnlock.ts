import { useEffect, useRef } from 'react'
import type { BiometricStore } from './biometricStore'
import { canUseBiometrics } from './useBiometrics'
import type { BiometricSnapshot } from './biometricStore'

export type BiometricPromptLabels = {
  // The button that asks for the fingerprint again.
  use: string
  // Said by the system in its own dialog.
  reason: string
  // The button of that dialog that goes back to the PIN.
  cancel: string
}

// Asks for the fingerprint once as soon as the screen appears, and gives the way to ask again.
// `onMatch` runs when it matches. The PIN is always still there if it does not.
export function useBiometricUnlock(
  store: BiometricStore,
  snapshot: BiometricSnapshot,
  labels: BiometricPromptLabels,
  onMatch: () => void,
): { offered: boolean; ask: () => void } {
  const offered = canUseBiometrics(snapshot)
  const asked = useRef(false)
  const onMatchRef = useRef(onMatch)
  useEffect(() => {
    onMatchRef.current = onMatch
  })

  async function ask() {
    const matched = await store.prompt({ reason: labels.reason, cancel: labels.cancel })
    if (matched) onMatchRef.current()
  }

  useEffect(() => {
    if (!offered || asked.current) return
    asked.current = true
    void ask()
    // It asks once, when the fingerprint turns out to be ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered])

  return { offered, ask: () => void ask() }
}
