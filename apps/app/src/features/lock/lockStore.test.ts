import { describe, expect, it, vi } from 'vitest'
import { LOCK_STORAGE_KEY, readLock } from './lockStorage'
import type { LockStorage } from './lockStorage'
import { createLockStore } from './lockStore'

function memoryStorage(): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

// A clock that only moves when the test says so.
function setup() {
  const storage = memoryStorage()
  const clock = { time: 1_000_000 }
  const open = () => createLockStore(storage, { now: () => clock.time, iterations: 1000 })
  return { storage, clock, open }
}

// A store with a PIN, as the app finds it when it is opened again: locked.
async function withPin(pin = '4821') {
  const parts = setup()
  await parts.open().setPin(pin)
  return { ...parts, store: parts.open() }
}

async function failTimes(store: ReturnType<typeof createLockStore>, times: number) {
  for (let index = 0; index < times; index += 1) await store.unlock('0000')
}

describe('the lock of the app', () => {
  it('has no PIN at first, and it never asks for one that does not exist', async () => {
    const { open } = setup()
    const store = open()
    expect(store.getSnapshot().config).toBeNull()
    expect(await store.unlock('1234')).toEqual({ ok: true })
  })

  it('puts a PIN on the app, and the user who did it is still in', async () => {
    const { open, storage } = setup()
    const store = open()
    await store.setPin('4821')
    expect(store.getSnapshot().config).not.toBeNull()
    expect(store.getSnapshot().unlocked).toBe(true)
    const saved = storage.data.get(LOCK_STORAGE_KEY) ?? ''
    expect(saved).not.toContain('4821')
    expect(readLock(storage)).not.toBeNull()
  })

  it('starts locked every time the app is opened, even though the PIN was given before', async () => {
    const { open, store } = await withPin()
    expect(store.getSnapshot().unlocked).toBe(false)
    expect(await store.unlock('4821')).toEqual({ ok: true })
    expect(store.getSnapshot().unlocked).toBe(true)
    // The app is closed and opened again: a new store, from what was kept.
    expect(open().getSnapshot().unlocked).toBe(false)
  })

  it('does not open with a wrong PIN', async () => {
    const { store } = await withPin()
    expect(await store.unlock('9999')).toEqual({ ok: false, reason: 'wrong' })
    expect(store.getSnapshot().unlocked).toBe(false)
  })

  it('does not count something that cannot be a PIN as a try', async () => {
    const { store } = await withPin()
    for (let index = 0; index < 10; index += 1) {
      expect(await store.unlock('12')).toEqual({ ok: false, reason: 'wrong' })
    }
    expect(store.getSnapshot().config?.attempts.failures).toBe(0)
  })

  describe('after wrong PINs', () => {
    it('lets the first four fail with no wait', async () => {
      const { store } = await withPin()
      await failTimes(store, 4)
      expect(store.getSnapshot().config?.attempts).toEqual({ failures: 4, lockedUntil: 0 })
      expect(await store.unlock('4821')).toEqual({ ok: true })
    })

    it('waits 10 seconds, then 30, then a minute, and stays at a minute', async () => {
      const { store, clock } = await withPin()
      await failTimes(store, 5)
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })

      clock.time += 10_000
      expect(await store.unlock('0000')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 30_000,
      })

      clock.time += 30_000
      expect(await store.unlock('0000')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 60_000,
      })

      clock.time += 60_000
      expect(await store.unlock('0000')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 60_000,
      })
      clock.time += 60_000
      expect(await store.unlock('0000')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 60_000,
      })
    })

    it('says how much of the wait is left', async () => {
      const { store, clock } = await withPin()
      await failTimes(store, 5)
      clock.time += 4_000
      expect(await store.unlock('4821')).toEqual({ ok: false, reason: 'waiting', retryInMs: 6_000 })
    })

    it('opens with the right PIN once the wait is over, and starts again from nothing', async () => {
      const { store, clock, storage } = await withPin()
      await failTimes(store, 7)
      clock.time += 60_000
      expect(await store.unlock('4821')).toEqual({ ok: true })
      expect(store.getSnapshot().unlocked).toBe(true)
      expect(readLock(storage)?.attempts).toEqual({ failures: 0, lockedUntil: 0 })
    })

    it('starts at the first wait again after a right PIN, not at the last one', async () => {
      const { store, clock } = await withPin()
      await failTimes(store, 7)
      clock.time += 60_000
      await store.unlock('4821')
      await failTimes(store, 4)
      expect(store.getSnapshot().config?.attempts.lockedUntil).toBe(0)
      await store.unlock('0000')
      expect(store.getSnapshot().config?.attempts.lockedUntil).toBe(clock.time + 10_000)
    })

    it('keeps the wait when the app is closed and opened again', async () => {
      const { store, open } = await withPin()
      await failTimes(store, 5)
      const reopened = open()
      expect(await reopened.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
    })

    it('never waits more than a minute, even if the clock was moved back', async () => {
      const { store, clock } = await withPin()
      await failTimes(store, 7)
      clock.time -= 5 * 60 * 60 * 1000
      expect(await store.unlock('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 60_000,
      })
    })

    it('does not delete anything: the PIN is still there after many failures', async () => {
      const { store, storage } = await withPin()
      await failTimes(store, 12)
      expect(readLock(storage)?.pin).toBeDefined()
    })
  })

  describe('opening with the fingerprint', () => {
    it('opens the app without a PIN, and without counting as a try', async () => {
      const { store } = await withPin()
      store.openWithDevice()
      expect(store.getSnapshot().unlocked).toBe(true)
      expect(store.getSnapshot().config?.attempts.failures).toBe(0)
    })

    it('is not stopped by a wait, which is only for guessing a PIN', async () => {
      const { store } = await withPin()
      await failTimes(store, 5)
      store.openWithDevice()
      expect(store.getSnapshot().unlocked).toBe(true)
    })

    it('does nothing when the app has no PIN', async () => {
      const { open } = setup()
      const store = open()
      const before = store.getSnapshot()
      store.openWithDevice()
      expect(store.getSnapshot()).toBe(before)
    })
  })

  describe('changing the PIN', () => {
    it('needs the current PIN', async () => {
      const { store } = await withPin()
      expect(await store.changePin('9999', '1111')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('1111')).toEqual({ ok: false, reason: 'wrong' })
    })

    it('makes the new PIN the one that opens the app', async () => {
      const { store, open } = await withPin()
      expect(await store.changePin('4821', '1111')).toEqual({ ok: true })
      const reopened = open()
      expect(await reopened.unlock('4821')).toEqual({ ok: false, reason: 'wrong' })
      expect(await reopened.unlock('1111')).toEqual({ ok: true })
    })

    it('is not a way around the waits', async () => {
      const { store } = await withPin()
      await failTimes(store, 5)
      expect(await store.changePin('4821', '1111')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
    })

    it('counts a wrong current PIN as a failure', async () => {
      const { store } = await withPin()
      await store.changePin('9999', '1111')
      expect(store.getSnapshot().config?.attempts.failures).toBe(1)
    })
  })

  describe('removing the PIN', () => {
    it('needs the current PIN', async () => {
      const { store } = await withPin()
      expect(await store.removePin('9999')).toEqual({ ok: false, reason: 'wrong' })
      expect(store.getSnapshot().config).not.toBeNull()
    })

    it('takes the lock off, in memory and on the device', async () => {
      const { store, storage, open } = await withPin()
      expect(await store.removePin('4821')).toEqual({ ok: true })
      expect(store.getSnapshot().config).toBeNull()
      expect(storage.data.has(LOCK_STORAGE_KEY)).toBe(false)
      expect(open().getSnapshot().config).toBeNull()
    })

    it('is not a way around the waits', async () => {
      const { store } = await withPin()
      await failTimes(store, 5)
      expect(await store.removePin('4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
      expect(store.getSnapshot().config).not.toBeNull()
    })
  })

  it('tells whoever listens when something changes, and stops when they leave', async () => {
    const { store } = await withPin()
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    await store.unlock('4821')
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    stop()
    await store.removePin('4821')
    expect(listener).not.toHaveBeenCalled()
  })

  it('keeps working when the device does not let it save', async () => {
    const storage: LockStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('full')
      },
    }
    const store = createLockStore(storage, { iterations: 1000 })
    await store.setPin('4821')
    expect(store.getSnapshot().config).not.toBeNull()
    expect(await store.removePin('4821')).toEqual({ ok: true })
    expect(store.getSnapshot().config).toBeNull()
  })
})
