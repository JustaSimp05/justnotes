import { describe, expect, it, vi } from 'vitest'
import type { AppRelease, UpdateCheck } from './release'
import { availableRelease, createUpdateStore } from './updateStore'

const release: AppRelease = {
  version: '0.9.0',
  publishedAt: null,
  pageUrl: 'https://example.test',
  notes: { version: '0.9.0', date: null, groups: [] },
  assets: [],
}
const available: UpdateCheck = { status: 'available', release }

describe('createUpdateStore', () => {
  it('keeps what the check found and says when it is checking', async () => {
    const store = createUpdateStore('0.8.0', async () => available)
    const refreshing = store.refresh()
    expect(store.getSnapshot().checking).toBe(true)
    await refreshing
    expect(store.getSnapshot().checking).toBe(false)
    expect(availableRelease(store.getSnapshot())?.version).toBe('0.9.0')
  })

  it('does one check at a time', async () => {
    const check = vi.fn(async () => available)
    const store = createUpdateStore('0.8.0', check)
    await Promise.all([store.refresh(), store.refresh()])
    expect(check).toHaveBeenCalledTimes(1)
  })

  it('keeps a newer version it found when a later check has no connection', async () => {
    const answers: UpdateCheck[] = [available, { status: 'unavailable' }]
    const store = createUpdateStore('0.8.0', async () => answers.shift() as UpdateCheck)
    await store.refresh()
    await store.refresh()
    expect(availableRelease(store.getSnapshot())?.version).toBe('0.9.0')
  })

  it('remembers which version the user closed the bar of', async () => {
    const store = createUpdateStore('0.8.0', async () => available)
    await store.refresh()
    store.dismiss()
    expect(store.getSnapshot().dismissed).toBe('0.9.0')
  })

  it('opens and closes the window and tells the listeners', () => {
    const store = createUpdateStore('0.8.0', async () => ({ status: 'current' }))
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    store.openDialog()
    expect(store.getSnapshot().dialogOpen).toBe(true)
    store.closeDialog()
    expect(store.getSnapshot().dialogOpen).toBe(false)
    stop()
    store.openDialog()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
