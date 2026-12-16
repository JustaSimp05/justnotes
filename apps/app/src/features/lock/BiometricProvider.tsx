import type { ReactNode } from 'react'
import { BiometricContext } from './lockContext'
import type { BiometricStore } from './biometricStore'

// Gives the components another fingerprint, for example a fake one in tests.
export function BiometricProvider({
  store,
  children,
}: {
  store: BiometricStore
  children: ReactNode
}) {
  return <BiometricContext.Provider value={store}>{children}</BiometricContext.Provider>
}
