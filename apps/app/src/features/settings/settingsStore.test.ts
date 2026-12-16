import { describe, expect, it, vi } from 'vitest'
import { createSettingsStore, SETTINGS_STORAGE_KEY } from './settingsStore'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('createSettingsStore', () => {
  it('starts with what was saved before', () => {
    const storage = memoryStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({ theme: { value: 'dark', updatedAt: 1 } }),
    })
    expect(createSettingsStore(storage).getSnapshot().theme?.value).toBe('dark')
  })

  it('saves a change with its time and tells the listeners', () => {
    const storage = memoryStorage()
    const store = createSettingsStore(storage, { now: () => 99 })
    const listener = vi.fn()
    store.subscribe(listener)

    store.set('theme', 'light')

    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getSnapshot()).toEqual({ theme: { value: 'light', updatedAt: 99 } })
    expect(JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) ?? '')).toEqual({
      theme: { value: 'light', updatedAt: 99 },
    })
  })

  it('returns the same snapshot until something changes', () => {
    const store = createSettingsStore(memoryStorage())
    expect(store.getSnapshot()).toBe(store.getSnapshot())
  })

  it('stops telling a listener that unsubscribed', () => {
    const store = createSettingsStore(memoryStorage())
    const listener = vi.fn()
    store.subscribe(listener)()
    store.set('theme', 'dark')
    expect(listener).not.toHaveBeenCalled()
  })

  it('keeps working when the device refuses to save', () => {
    const store = createSettingsStore({
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
    })
    store.set('theme', 'dark')
    expect(store.getSnapshot().theme?.value).toBe('dark')
  })

  it('reloads when another tab changes the settings', () => {
    const storage = memoryStorage()
    const target = new EventTarget()
    const store = createSettingsStore(storage, { events: target as unknown as Window })
    const listener = vi.fn()
    store.subscribe(listener)

    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ theme: { value: 'dark', updatedAt: 3 } }),
    )
    target.dispatchEvent(Object.assign(new Event('storage'), { key: SETTINGS_STORAGE_KEY }))

    expect(store.getSnapshot().theme?.value).toBe('dark')
    expect(listener).toHaveBeenCalledTimes(1)

    target.dispatchEvent(Object.assign(new Event('storage'), { key: 'other' }))
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
