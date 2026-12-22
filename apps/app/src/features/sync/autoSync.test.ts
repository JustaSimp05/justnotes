import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountStore } from '../account/accountStore'
import type { AccountApi } from '../account/types'
import { db } from '../notes/db'
import { addNote, editNote } from '../notes/operations'
import { startAutoSync } from './autoSync'
import type { SyncEngine, SyncStatus } from './engine'
import { holdChange, listPending } from './pending'

function fakeEngine() {
  const syncNow = vi.fn(async () => {})
  const engine: SyncEngine = {
    getSnapshot: () => ({ status: 'idle', lastSyncAt: null, held: 0 }),
    subscribe: () => () => {},
    syncNow,
    acceptLink: async () => {},
    declineLink: async () => {},
  }
  return { engine, syncNow }
}

function accountApi() {
  let emit: (email: string | null) => void = () => {}
  const api: AccountApi = {
    onChange: (listener) => {
      emit = listener
      return () => {}
    },
    signUp: async () => ({ ok: true, needsCode: true }),
    confirmSignUp: async () => ({ ok: true }),
    resendCode: async () => ({ ok: true }),
    signIn: async () => ({ ok: true }),
    signOut: async () => ({ ok: true }),
    changePassword: vi.fn().mockResolvedValue({ ok: true }),
    updateName: async () => ({ ok: true }),
    requestEmailChange: async () => ({ ok: true }),
    confirmEmailChange: async () => ({ ok: true, done: true }),
    requestPasswordReset: async () => ({ ok: true }),
    resetPassword: async () => ({ ok: true }),
  }
  return { api, emit: (email: string | null) => emit(email) }
}

beforeEach(async () => {
  await db.notes.clear()
  await db.pending.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

// An engine whose rounds end with the statuses given, one after the other, and then with idle.
function engineEndingWith(statuses: SyncStatus[]) {
  let status: SyncStatus = 'idle'
  const syncNow = vi.fn(async () => {
    status = statuses.shift() ?? 'idle'
  })
  const engine: SyncEngine = {
    getSnapshot: () => ({ status, lastSyncAt: null, held: 0 }),
    subscribe: () => () => {},
    syncNow,
    acceptLink: async () => {},
    declineLink: async () => {},
  }
  return { engine, syncNow }
}

describe('startAutoSync', () => {
  it('syncs once when it starts', () => {
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
    })
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('syncs when the user signs in, and not when they sign out', () => {
    const { engine, syncNow } = fakeEngine()
    const { api, emit } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
    })
    syncNow.mockClear()
    emit('ana@example.com')
    expect(syncNow).toHaveBeenCalledTimes(1)
    emit(null)
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('syncs when the internet comes back', () => {
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
    })
    syncNow.mockClear()
    window.dispatchEvent(new Event('online'))
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('syncs when the app is shown again, not when it is hidden', () => {
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
    })
    syncNow.mockClear()
    const state = vi.spyOn(document, 'visibilityState', 'get')
    state.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(syncNow).not.toHaveBeenCalled()
    state.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(syncNow).toHaveBeenCalledTimes(1)
    state.mockRestore()
    stop()
  })

  it('syncs every few minutes while the app is visible, and not while hidden', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      intervalMs: 1000,
    })
    syncNow.mockClear()
    vi.advanceTimersByTime(3000)
    expect(syncNow).toHaveBeenCalledTimes(3)

    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    vi.advanceTimersByTime(3000)
    expect(syncNow).toHaveBeenCalledTimes(3)
    state.mockRestore()
    stop()
  })

  it('waits longer between the rounds of the timer while changes are heard in real time', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    let time = 0
    let live = true
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      intervalMs: 1000,
      liveIntervalMs: 3000,
      isLive: () => live,
      now: () => time,
    })
    syncNow.mockClear()

    // Ticks before the long wait is over do nothing.
    time = 1000
    vi.advanceTimersByTime(1000)
    time = 2000
    vi.advanceTimersByTime(1000)
    expect(syncNow).not.toHaveBeenCalled()
    // Once it is over, there is a round.
    time = 3000
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenCalledTimes(1)

    // If the feed is not connected any more, the short wait is back.
    live = false
    time = 4000
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenCalledTimes(2)
    stop()
  })

  it('syncs a moment after a change on this device, once for several changes', async () => {
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      debounceMs: 40,
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    syncNow.mockClear()

    const note = await addNote({ title: 'A' })
    await editNote(note.id, { title: 'B' })
    await editNote(note.id, { title: 'C' })
    expect(syncNow).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(syncNow).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 120))
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('does not start a round for something that is only held back by a conflict', async () => {
    const note = await addNote({ title: 'A' })
    const { engine, syncNow } = fakeEngine()
    const { api } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      debounceMs: 20,
    })
    await new Promise((resolve) => setTimeout(resolve, 100))
    await holdChange('note', note.id)
    syncNow.mockClear()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect((await listPending())[0].held).toBe(true)
    expect(syncNow).not.toHaveBeenCalled()
    stop()
  })

  it('stops everything when asked', async () => {
    const { engine, syncNow } = fakeEngine()
    const { api, emit } = accountApi()
    const stop = startAutoSync(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      debounceMs: 20,
    })
    stop()
    syncNow.mockClear()
    emit('ana@example.com')
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    await addNote({ title: 'After stopping' })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(syncNow).not.toHaveBeenCalled()
  })
})

describe('startAutoSync retries', () => {
  const account = () => createAccountStore(accountApi().api, { getItem: () => null })
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  it('tries again soon after a round without a connection, until it goes through', async () => {
    const { engine, syncNow } = engineEndingWith(['offline', 'offline', 'error'])
    const stop = startAutoSync(engine, { account: account(), retryStepsMs: [10, 10, 10] })
    // The first round, and three more tries: offline, error, and then it goes through.
    await vi.waitFor(() => expect(syncNow).toHaveBeenCalledTimes(4))
    await wait(80)
    expect(syncNow).toHaveBeenCalledTimes(4)
    stop()
  })

  it('does not try again when the round went through', async () => {
    const { engine, syncNow } = engineEndingWith([])
    const stop = startAutoSync(engine, { account: account(), retryStepsMs: [10] })
    await wait(60)
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('waits at least the step of each try, and keeps the longest one', async () => {
    const times: number[] = []
    const { engine, syncNow } = engineEndingWith(['offline', 'offline', 'offline', 'offline'])
    syncNow.mockImplementation(async () => {
      times.push(Date.now())
    })
    let status: SyncStatus = 'offline'
    engine.getSnapshot = () => ({ status, lastSyncAt: null, held: 0 })
    const stop = startAutoSync(engine, { account: account(), retryStepsMs: [30, 90] })
    await vi.waitFor(() => expect(times.length).toBeGreaterThanOrEqual(4), { timeout: 3000 })
    status = 'idle'
    stop()
    // A timer never fires early, so these minimums hold however slow the machine is.
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(25)
    expect(times[2] - times[1]).toBeGreaterThanOrEqual(85)
    expect(times[3] - times[2]).toBeGreaterThanOrEqual(85)
  })

  it('does not try while the app is hidden, and does when it is shown again', async () => {
    const { engine, syncNow } = engineEndingWith(['offline'])
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const stop = startAutoSync(engine, { account: account(), retryStepsMs: [10] })
    await wait(60)
    expect(syncNow).toHaveBeenCalledTimes(1)
    state.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(syncNow).toHaveBeenCalledTimes(2))
    state.mockRestore()
    stop()
  })

  it('stops trying when it is stopped', async () => {
    const { engine, syncNow } = engineEndingWith(['offline', 'offline', 'offline'])
    const stop = startAutoSync(engine, { account: account(), retryStepsMs: [30] })
    await vi.waitFor(() => expect(syncNow).toHaveBeenCalledTimes(1))
    stop()
    await wait(100)
    expect(syncNow).toHaveBeenCalledTimes(1)
  })
})
