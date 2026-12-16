import { describe, expect, it } from 'vitest'
import { FOLDER_LOCKS_STORAGE_KEY, readFolderLocks, writeFolderLocks } from './folderLockStorage'
import { LOCK_STORAGE_KEY } from './lockStorage'
import type { LockConfig, LockStorage } from './lockStorage'
import { NO_ATTEMPTS } from './lockout'

function memoryStorage(initial?: string): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(FOLDER_LOCKS_STORAGE_KEY, initial)
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const pin = { salt: 'c2FsdA==', hash: 'aGFzaA==', iterations: 1000 }
const config: LockConfig = { pin, attempts: NO_ATTEMPTS }

describe('folder lock storage', () => {
  it('has no PINs when nothing was saved', () => {
    expect(readFolderLocks(memoryStorage())).toEqual({})
  })

  it('reads what it wrote, with the failures and the wait of each folder', () => {
    const storage = memoryStorage()
    const locks = {
      work: config,
      ideas: { pin, attempts: { failures: 6, lockedUntil: 99 } },
    }
    writeFolderLocks(storage, locks)
    expect(readFolderLocks(storage)).toEqual(locks)
  })

  it('keeps its own key, apart from the PIN of the app and from the settings', () => {
    expect(FOLDER_LOCKS_STORAGE_KEY).not.toBe(LOCK_STORAGE_KEY)
    expect(FOLDER_LOCKS_STORAGE_KEY).not.toBe('justnotes.settings')
  })

  it('removes the key when no folder has a PIN any more', () => {
    const storage = memoryStorage()
    writeFolderLocks(storage, { work: config })
    writeFolderLocks(storage, {})
    expect(storage.data.has(FOLDER_LOCKS_STORAGE_KEY)).toBe(false)
  })

  it.each([
    ['text that is not JSON', '{oops'],
    ['a list', '[]'],
    ['a number', '7'],
    ['null', 'null'],
  ])('counts %s as no PINs, never as an error', (_name, text) => {
    expect(readFolderLocks(memoryStorage(text))).toEqual({})
  })

  it('drops a broken entry without losing the good ones', () => {
    const text = JSON.stringify({ work: config, broken: { pin: 'x' }, empty: null })
    expect(readFolderLocks(memoryStorage(text))).toEqual({ work: config })
  })

  it('counts a storage that fails as no PINs', () => {
    const broken: LockStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {},
      removeItem: () => {},
    }
    expect(readFolderLocks(broken)).toEqual({})
  })
})
