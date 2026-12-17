import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountStore } from '../account/accountStore'
import type { AccountApi } from '../account/types'
import { db } from '../notes/db'
import { addNote, editNote } from '../notes/operations'
import { startAutoSync } from './autoSync'
import type { SyncEngine } from './engine'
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
