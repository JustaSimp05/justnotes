import { describe, expect, it } from 'vitest'
import { clearLock, LOCK_STORAGE_KEY, readLock, writeLock } from './lockStorage'
import type { LockConfig, LockStorage } from './lockStorage'
import { NO_ATTEMPTS } from './lockout'

function memoryStorage(initial?: string): LockStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(LOCK_STORAGE_KEY, initial)
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const pin = { salt: 'c2FsdA==', hash: 'aGFzaA==', iterations: 1000 }
const config: LockConfig = { pin, attempts: NO_ATTEMPTS }

describe('lock storage', () => {
  it('has no lock when nothing was saved', () => {
    expect(readLock(memoryStorage())).toBeNull()
  })

  it('reads what it wrote', () => {
    const storage = memoryStorage()
    writeLock(storage, config)
    expect(readLock(storage)).toEqual(config)
  })

  it('keeps the failures and the wait, so closing the app does not clear them', () => {
    const storage = memoryStorage()
    const waiting = { pin, attempts: { failures: 6, lockedUntil: 123_456 } }
    writeLock(storage, waiting)
    expect(readLock(storage)).toEqual(waiting)
  })

  it('is kept apart from the settings that travel with the account', () => {
    expect(LOCK_STORAGE_KEY).not.toBe('justnotes.settings')
  })

  it('removes the PIN', () => {
    const storage = memoryStorage()
    writeLock(storage, config)
    clearLock(storage)
    expect(readLock(storage)).toBeNull()
    expect(storage.data.has(LOCK_STORAGE_KEY)).toBe(false)
  })

  it.each([
    ['text that is not JSON', '{oops'],
    ['a list', '[]'],
    ['a number', '7'],
    ['no PIN', JSON.stringify({})],
    ['a PIN that is not an object', JSON.stringify({ pin: 'x' })],
    ['a PIN without a salt', JSON.stringify({ pin: { hash: 'a', iterations: 1 } })],
    [
      'a PIN with a hash that is not text',
      JSON.stringify({ pin: { salt: 'a', hash: 5, iterations: 1 } }),
    ],
    ['a PIN with no work factor', JSON.stringify({ pin: { salt: 'a', hash: 'b' } })],
    [
      'a PIN with a work factor of zero',
      JSON.stringify({ pin: { salt: 'a', hash: 'b', iterations: 0 } }),
    ],
    [
      'a PIN with a work factor that is not whole',
      JSON.stringify({ pin: { salt: 'a', hash: 'b', iterations: 1.5 } }),
    ],
  ])('counts %s as no lock, never as an error', (_name, text) => {
    expect(readLock(memoryStorage(text))).toBeNull()
  })

  it('counts a storage that fails as no lock', () => {
    const broken: LockStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {},
      removeItem: () => {},
    }
    expect(readLock(broken)).toBeNull()
  })

  it('drops the fields it does not know', () => {
    const storage = memoryStorage(JSON.stringify({ ...config, extra: 1 }))
    expect(readLock(storage)).toEqual(config)
  })

  it('reads a PIN saved before the attempts existed as having none', () => {
    const storage = memoryStorage(JSON.stringify({ pin }))
    expect(readLock(storage)).toEqual(config)
  })

  it.each([
    ['not an object', 'x'],
    ['failures that are negative', { failures: -1, lockedUntil: 0 }],
    ['failures that are not whole', { failures: 1.5, lockedUntil: 0 }],
    ['a wait that is not a number', { failures: 1, lockedUntil: 'soon' }],
    ['a wait that is negative', { failures: 1, lockedUntil: -5 }],
    ['no wait', { failures: 3 }],
  ])('counts attempts that are %s as no attempts, never as a lock out', (_name, attempts) => {
    const storage = memoryStorage(JSON.stringify({ pin, attempts }))
    expect(readLock(storage)).toEqual(config)
  })
})
