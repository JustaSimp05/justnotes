import { describe, expect, it, vi } from 'vitest'
import { createDeviceBiometrics, noBiometrics } from './biometric'
import type { Biometrics } from './biometric'
import { BIOMETRIC_STORAGE_KEY, createBiometricStore } from './biometricStore'
import type { LockStorage } from './lockStorage'

const text = { reason: 'Unlock', cancel: 'Use PIN' }

function memoryStorage(initial?: string): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(BIOMETRIC_STORAGE_KEY, initial)
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

function fakeBiometrics(options: { available?: boolean; matches?: boolean } = {}) {
  const { available = true, matches = true } = options
  const authenticate = vi.fn(async () => matches)
  const biometrics: Biometrics = { isAvailable: async () => available, authenticate }
  return { biometrics, authenticate }
}

async function ready(options: { available?: boolean; matches?: boolean; stored?: string } = {}) {
  const storage = memoryStorage(options.stored)
  const fake = fakeBiometrics(options)
  const store = createBiometricStore(storage, fake.biometrics)
  await store.refresh()
  return { storage, store, ...fake }
}

describe('the fingerprint of the device', () => {
  it('is off, and not known to be there, until the device is asked', () => {
    const store = createBiometricStore(memoryStorage(), fakeBiometrics().biometrics)
    expect(store.getSnapshot()).toEqual({ available: false, enabled: false })
  })

  it('learns from the device whether it has a fingerprint ready', async () => {
    expect((await ready()).store.getSnapshot().available).toBe(true)
    expect((await ready({ available: false })).store.getSnapshot().available).toBe(false)
  })

  it('remembers the choice of the user between openings of the app', async () => {
    const { storage } = await ready({ stored: 'on' })
    expect(createBiometricStore(storage, fakeBiometrics().biometrics).getSnapshot().enabled).toBe(
      true,
    )
  })

  it('keeps its own key, apart from the settings that travel with the account', () => {
    expect(BIOMETRIC_STORAGE_KEY).not.toBe('justnotes.settings')
    expect(BIOMETRIC_STORAGE_KEY).not.toBe('justnotes.lock')
  })

  it('counts a storage that fails as off', () => {
    const broken: LockStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {},
      removeItem: () => {},
    }
    expect(createBiometricStore(broken, fakeBiometrics().biometrics).getSnapshot().enabled).toBe(
      false,
    )
  })

  describe('turning it on', () => {
    it('asks for the fingerprint once, so the user knows it works, and then keeps it', async () => {
      const { store, storage, authenticate } = await ready()
      expect(await store.setEnabled(true, text)).toBe(true)
      expect(authenticate).toHaveBeenCalledWith(text)
      expect(store.getSnapshot().enabled).toBe(true)
      expect(storage.data.get(BIOMETRIC_STORAGE_KEY)).toBe('on')
    })

    it('stays off when the fingerprint does not match', async () => {
      const { store, storage } = await ready({ matches: false })
      expect(await store.setEnabled(true, text)).toBe(false)
      expect(store.getSnapshot().enabled).toBe(false)
      expect(storage.data.has(BIOMETRIC_STORAGE_KEY)).toBe(false)
    })

    it('cannot be turned on in a device that has no fingerprint', async () => {
      const { store, authenticate } = await ready({ available: false })
      expect(await store.setEnabled(true, text)).toBe(false)
      expect(authenticate).not.toHaveBeenCalled()
    })
  })

  it('turns off with no fingerprint needed', async () => {
    const { store, storage, authenticate } = await ready({ stored: 'on' })
    expect(await store.setEnabled(false, text)).toBe(true)
    expect(store.getSnapshot().enabled).toBe(false)
    expect(storage.data.has(BIOMETRIC_STORAGE_KEY)).toBe(false)
    expect(authenticate).not.toHaveBeenCalled()
  })

  describe('prompting', () => {
    it('asks the system when it is on and available', async () => {
      const { store, authenticate } = await ready({ stored: 'on' })
      expect(await store.prompt(text)).toBe(true)
      expect(authenticate).toHaveBeenCalledWith(text)
    })

    it('is false when the fingerprint does not match', async () => {
      const { store } = await ready({ stored: 'on', matches: false })
      expect(await store.prompt(text)).toBe(false)
    })

    it('never asks when the user did not choose it', async () => {
      const { store, authenticate } = await ready()
      expect(await store.prompt(text)).toBe(false)
      expect(authenticate).not.toHaveBeenCalled()
    })

    it('never asks when the device has no fingerprint, even if it was chosen before', async () => {
      const { store, authenticate } = await ready({ stored: 'on', available: false })
      expect(await store.prompt(text)).toBe(false)
      expect(authenticate).not.toHaveBeenCalled()
    })
  })

  it('tells whoever listens when something changes, and stops when they leave', async () => {
    const { store } = await ready()
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    await store.setEnabled(true, text)
    expect(listener).toHaveBeenCalledTimes(1)
    stop()
    await store.setEnabled(false, text)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('the fingerprint outside the phone', () => {
  it('is never there on the web or the desktop', async () => {
    const biometrics = createDeviceBiometrics()
    expect(biometrics).toBe(noBiometrics)
    expect(await biometrics.isAvailable()).toBe(false)
    expect(await biometrics.authenticate(text)).toBe(false)
  })
})
