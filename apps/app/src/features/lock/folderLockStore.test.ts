import { describe, expect, it, vi } from 'vitest'
import { FOLDER_LOCKS_STORAGE_KEY, readFolderLocks } from './folderLockStorage'
import { createFolderLockStore } from './folderLockStore'
import type { FolderLockStore } from './folderLockStore'
import type { LockStorage } from './lockStorage'

function memoryStorage(): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

function setup() {
  const storage = memoryStorage()
  const clock = { time: 1_000_000 }
  const open = () => createFolderLockStore(storage, { now: () => clock.time, iterations: 1000 })
  return { storage, clock, open }
}

// A folder with a PIN, as the app finds it when it is opened again: locked.
async function withPin(folderId = 'work', pin = '4821') {
  const parts = setup()
  await parts.open().setPin(folderId, pin)
  return { ...parts, store: parts.open() }
}

async function failTimes(store: FolderLockStore, folderId: string, times: number) {
  for (let index = 0; index < times; index += 1) await store.unlock(folderId, '0000')
}

describe('the PIN of a folder', () => {
  it('has no PINs at first, and never asks for one that does not exist', async () => {
    const { open } = setup()
    const store = open()
    expect(store.getSnapshot().locks).toEqual({})
    expect(await store.unlock('work', '1234')).toEqual({ ok: true })
  })

  it('puts a PIN on one folder and leaves the others alone', async () => {
    const { open, storage } = setup()
    const store = open()
    await store.setPin('work', '4821')
    expect(Object.keys(store.getSnapshot().locks)).toEqual(['work'])
    expect(store.getSnapshot().unlocked.has('work')).toBe(true)
    const saved = storage.data.get(FOLDER_LOCKS_STORAGE_KEY) ?? ''
    expect(saved).not.toContain('4821')
    expect(Object.keys(readFolderLocks(storage))).toEqual(['work'])
  })

  it('starts locked every time the app is opened', async () => {
    const { open, store } = await withPin()
    expect(store.getSnapshot().unlocked.has('work')).toBe(false)
    expect(await store.unlock('work', '4821')).toEqual({ ok: true })
    expect(store.getSnapshot().unlocked.has('work')).toBe(true)
    expect(open().getSnapshot().unlocked.has('work')).toBe(false)
  })

  it('does not open with a wrong PIN', async () => {
    const { store } = await withPin()
    expect(await store.unlock('work', '9999')).toEqual({ ok: false, reason: 'wrong' })
    expect(store.getSnapshot().unlocked.has('work')).toBe(false)
  })

  it('does not count something that cannot be a PIN as a try', async () => {
    const { store } = await withPin()
    for (let index = 0; index < 10; index += 1) await store.unlock('work', '12')
    expect(store.getSnapshot().locks.work.attempts.failures).toBe(0)
  })

  it('keeps the PINs of two folders apart', async () => {
    const { open } = setup()
    const first = open()
    await first.setPin('work', '1111')
    await first.setPin('ideas', '2222')
    const store = open()
    expect(await store.unlock('work', '2222')).toEqual({ ok: false, reason: 'wrong' })
    expect(await store.unlock('ideas', '1111')).toEqual({ ok: false, reason: 'wrong' })
    expect(await store.unlock('work', '1111')).toEqual({ ok: true })
    expect(store.getSnapshot().unlocked.has('ideas')).toBe(false)
  })

  describe('after wrong PINs', () => {
    it('lets the first four fail with no wait', async () => {
      const { store } = await withPin()
      await failTimes(store, 'work', 4)
      expect(store.getSnapshot().locks.work.attempts).toEqual({ failures: 4, lockedUntil: 0 })
      expect(await store.unlock('work', '4821')).toEqual({ ok: true })
    })

    it('waits 10 seconds, then 30, then a minute, and stays at a minute', async () => {
      const { store, clock } = await withPin()
      await failTimes(store, 'work', 5)
      expect(await store.unlock('work', '4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
      for (const expected of [30_000, 60_000, 60_000]) {
        clock.time += 60_000
        await store.unlock('work', '0000')
        expect(await store.unlock('work', '4821')).toEqual({
          ok: false,
          reason: 'waiting',
          retryInMs: expected,
        })
      }
    })

    it('waits only for the folder that failed', async () => {
      const { open } = setup()
      const first = open()
      await first.setPin('work', '1111')
      await first.setPin('ideas', '2222')
      const store = open()
      await failTimes(store, 'work', 5)
      expect(await store.unlock('ideas', '2222')).toEqual({ ok: true })
    })

    it('opens with the right PIN once the wait is over, and starts again from nothing', async () => {
      const { store, clock, storage } = await withPin()
      await failTimes(store, 'work', 7)
      clock.time += 60_000
      expect(await store.unlock('work', '4821')).toEqual({ ok: true })
      expect(readFolderLocks(storage).work.attempts).toEqual({ failures: 0, lockedUntil: 0 })
    })

    it('keeps the wait when the app is closed and opened again', async () => {
      const { store, open } = await withPin()
      await failTimes(store, 'work', 5)
      expect(await open().unlock('work', '4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
    })

    it('does not delete anything however many times it fails', async () => {
      const { store, storage } = await withPin()
      await failTimes(store, 'work', 12)
      expect(readFolderLocks(storage).work).toBeDefined()
    })
  })

  describe('opening with the fingerprint', () => {
    it('opens only that folder, without counting as a try', async () => {
      const { open } = setup()
      const first = open()
      await first.setPin('work', '1111')
      await first.setPin('ideas', '2222')
      const store = open()
      store.openWithDevice('work')
      expect(store.getSnapshot().unlocked.has('work')).toBe(true)
      expect(store.getSnapshot().unlocked.has('ideas')).toBe(false)
      expect(store.getSnapshot().locks.work.attempts.failures).toBe(0)
    })

    it('is not stopped by a wait, which is only for guessing a PIN', async () => {
      const { store } = await withPin()
      await failTimes(store, 'work', 5)
      store.openWithDevice('work')
      expect(store.getSnapshot().unlocked.has('work')).toBe(true)
    })

    it('does nothing for a folder that has no PIN', async () => {
      const { store } = await withPin()
      const before = store.getSnapshot()
      store.openWithDevice('other')
      expect(store.getSnapshot()).toBe(before)
    })
  })

  describe('changing the PIN', () => {
    it('needs the current PIN', async () => {
      const { store } = await withPin()
      expect(await store.changePin('work', '9999', '1111')).toEqual({ ok: false, reason: 'wrong' })
      expect(await store.unlock('work', '1111')).toEqual({ ok: false, reason: 'wrong' })
    })

    it('makes the new PIN the one that opens the folder', async () => {
      const { store, open } = await withPin()
      expect(await store.changePin('work', '4821', '1111')).toEqual({ ok: true })
      const reopened = open()
      expect(await reopened.unlock('work', '4821')).toEqual({ ok: false, reason: 'wrong' })
      expect(await reopened.unlock('work', '1111')).toEqual({ ok: true })
    })

    it('is not a way around the waits', async () => {
      const { store } = await withPin()
      await failTimes(store, 'work', 5)
      expect(await store.changePin('work', '4821', '1111')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
    })
  })

  describe('removing the PIN', () => {
    it('needs the current PIN', async () => {
      const { store } = await withPin()
      expect(await store.removePin('work', '9999')).toEqual({ ok: false, reason: 'wrong' })
      expect(store.getSnapshot().locks.work).toBeDefined()
    })

    it('takes the PIN off one folder, in memory and on the device', async () => {
      const { open } = setup()
      const first = open()
      await first.setPin('work', '1111')
      await first.setPin('ideas', '2222')
      const store = open()
      expect(await store.removePin('work', '1111')).toEqual({ ok: true })
      expect(Object.keys(store.getSnapshot().locks)).toEqual(['ideas'])
      expect(Object.keys(open().getSnapshot().locks)).toEqual(['ideas'])
    })

    it('removes the key from the device when it was the last PIN', async () => {
      const { store, storage } = await withPin()
      await store.removePin('work', '4821')
      expect(storage.data.has(FOLDER_LOCKS_STORAGE_KEY)).toBe(false)
    })

    it('is not a way around the waits', async () => {
      const { store } = await withPin()
      await failTimes(store, 'work', 5)
      expect(await store.removePin('work', '4821')).toEqual({
        ok: false,
        reason: 'waiting',
        retryInMs: 10_000,
      })
      expect(store.getSnapshot().locks.work).toBeDefined()
    })
  })

  describe('locking it again', () => {
    it('locks an open folder without closing the app', async () => {
      const { store } = await withPin()
      await store.unlock('work', '4821')
      store.lockNow('work')
      expect(store.getSnapshot().unlocked.has('work')).toBe(false)
      expect(store.getSnapshot().locks.work).toBeDefined()
      expect(await store.unlock('work', '4821')).toEqual({ ok: true })
    })

    it('does nothing for a folder that is not open', async () => {
      const { store } = await withPin()
      const before = store.getSnapshot()
      store.lockNow('work')
      expect(store.getSnapshot()).toBe(before)
    })
  })

  describe('forgetting a folder that was deleted', () => {
    it('drops its PIN', async () => {
      const { store, storage } = await withPin()
      store.forget('work')
      expect(store.getSnapshot().locks).toEqual({})
      expect(storage.data.has(FOLDER_LOCKS_STORAGE_KEY)).toBe(false)
    })

    it('does nothing for a folder that has no PIN', async () => {
      const { store } = await withPin()
      const before = store.getSnapshot()
      store.forget('other')
      expect(store.getSnapshot()).toBe(before)
    })
  })

  it('tells whoever listens when something changes, and stops when they leave', async () => {
    const { store } = await withPin()
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    await store.unlock('work', '4821')
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    stop()
    await store.removePin('work', '4821')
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
    const store = createFolderLockStore(storage, { iterations: 1000 })
    await store.setPin('work', '4821')
    expect(store.getSnapshot().locks.work).toBeDefined()
    expect(await store.removePin('work', '4821')).toEqual({ ok: true })
    expect(store.getSnapshot().locks).toEqual({})
  })
})
