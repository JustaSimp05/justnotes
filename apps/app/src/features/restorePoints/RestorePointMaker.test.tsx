import 'fake-indexeddb/auto'
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { SettingsProvider } from '../settings/SettingsProvider'
import { createSettingsStore } from '../settings/settingsStore'
import { RestorePointMaker, START_DELAY_MS } from './RestorePointMaker'

beforeEach(async () => {
  await db.notes.clear()
  await db.restorePoints.clear()
  await db.pending.clear()
  await addNote({ title: 'A' })
})

afterEach(() => {
  vi.useRealTimers()
})

// A store of settings that nobody touched, so the default settings are the ones used.
function freshSettings(saved: Record<string, string> = {}) {
  const memory = new Map(Object.entries(saved))
  return createSettingsStore({
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
  })
}

async function opened(store = freshSettings()) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  render(
    <SettingsProvider store={store}>
      <RestorePointMaker />
    </SettingsProvider>,
  )
  await vi.advanceTimersByTimeAsync(START_DELAY_MS + 100)
  vi.useRealTimers()
  // The point is written to the database a moment after the wait.
  await new Promise((resolve) => setTimeout(resolve, 100))
}

describe('RestorePointMaker', () => {
  it('makes a point a few seconds after the app opens, with the default settings', async () => {
    await opened()
    expect(await db.restorePoints.count()).toBe(1)
  })

  it('does not make it before the wait is over', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(
      <SettingsProvider store={freshSettings()}>
        <RestorePointMaker />
      </SettingsProvider>,
    )
    await vi.advanceTimersByTimeAsync(START_DELAY_MS - 500)
    vi.useRealTimers()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(await db.restorePoints.count()).toBe(0)
  })

  it('makes nothing when the user turned the automatic points off', async () => {
    await opened(
      freshSettings({
        'justnotes.settings': JSON.stringify({ restorePointsOn: { value: false, updatedAt: 1 } }),
      }),
    )
    expect(await db.restorePoints.count()).toBe(0)
  })
})
