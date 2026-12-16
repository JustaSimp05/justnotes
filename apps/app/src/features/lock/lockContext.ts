import { createContext } from 'react'
import { createDeviceBiometrics } from './biometric'
import { createBiometricStore } from './biometricStore'
import type { BiometricStore } from './biometricStore'
import { createFolderLockStore } from './folderLockStore'
import type { FolderLockStore } from './folderLockStore'
import { createLockStore } from './lockStore'
import type { LockStore } from './lockStore'

let defaultStore: LockStore | undefined

// The lock of the app, created the first time it is needed. It lives as long as the page, so
// closing the app and opening it again starts locked.
export function getDefaultLockStore(): LockStore {
  defaultStore ??= createLockStore(window.localStorage)
  return defaultStore
}

// Lets a part of the app (or a test) use another lock. Without one, the default is used.
export const LockContext = createContext<LockStore | null>(null)

let defaultFolderStore: FolderLockStore | undefined

// The PINs of the folders, created the first time they are needed. Like the lock of the app, it
// lives as long as the page, so closing the app and opening it again locks the folders again.
export function getDefaultFolderLockStore(): FolderLockStore {
  defaultFolderStore ??= createFolderLockStore(window.localStorage)
  return defaultFolderStore
}

// Lets a part of the app (or a test) use other folder PINs. Without them, the default is used.
export const FolderLockContext = createContext<FolderLockStore | null>(null)

let defaultBiometricStore: BiometricStore | undefined

// The choice of the fingerprint, created the first time it is needed.
export function getDefaultBiometricStore(): BiometricStore {
  defaultBiometricStore ??= createBiometricStore(window.localStorage, createDeviceBiometrics())
  return defaultBiometricStore
}

// Lets a part of the app (or a test) use another fingerprint. Without one, the default is used.
export const BiometricContext = createContext<BiometricStore | null>(null)
