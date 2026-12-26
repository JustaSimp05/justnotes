import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAccountStore } from '../account/accountStore'
import type { AccountApi } from '../account/types'
import type { SyncEngine } from './engine'
import { createSupabaseChangeFeed, startRealtime } from './realtime'
import type { ChangeFeed } from './realtime'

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

function fakeFeed() {
  const state = { listening: 0, stopped: 0, knock: (() => {}) as (table?: string) => void }
  const feed: ChangeFeed = {
    listen(onChange) {
      state.listening += 1
      state.knock = onChange
      return () => {
        state.stopped += 1
      }
    },
  }
  return { feed, state }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('startRealtime', () => {
  it('does not listen while nobody is signed in', () => {
    const { engine } = fakeEngine()
    const { api } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
    })
    expect(state.listening).toBe(0)
    stop()
  })

  it('listens once the user signs in, and stops when they sign out', () => {
    const { engine } = fakeEngine()
    const { api, emit } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
    })

    emit('ana@example.com')
    expect(state.listening).toBe(1)
    emit('ana@example.com')
    expect(state.listening).toBe(1)

    emit(null)
    expect(state.stopped).toBe(1)
    stop()
    expect(state.stopped).toBe(1)
  })

  it('listens from the start when somebody is already signed in', () => {
    const { engine } = fakeEngine()
    const { api } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, {
        getItem: () => JSON.stringify({ user: { email: 'ana@example.com' } }),
      }),
      feed,
    })
    expect(state.listening).toBe(1)
    stop()
    expect(state.stopped).toBe(1)
  })

  it('starts one round a moment after a change, whatever the number of changes', () => {
    const { engine, syncNow } = fakeEngine()
    const { api, emit } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
      debounceMs: 1000,
    })
    emit('ana@example.com')

    state.knock()
    state.knock()
    state.knock()
    expect(syncNow).not.toHaveBeenCalled()
    vi.advanceTimersByTime(999)
    expect(syncNow).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(syncNow).toHaveBeenCalledTimes(1)
    stop()
  })

  it('asks only for the parts that changed, and for everything when it cannot tell', () => {
    const { engine, syncNow } = fakeEngine()
    const { api, emit } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
      debounceMs: 1000,
    })
    emit('ana@example.com')

    state.knock('notes')
    state.knock('schedule_subjects')
    state.knock('notes')
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenCalledTimes(1)
    expect(syncNow).toHaveBeenLastCalledWith(new Set(['notes', 'schedules']))

    // The connection came back: any table may have changed.
    state.knock()
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenLastCalledWith()

    // A table this app does not know also asks for everything, and the lists do not carry over.
    state.knock('notes')
    state.knock('something_new')
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenLastCalledWith()
    state.knock('tags')
    vi.advanceTimersByTime(1000)
    expect(syncNow).toHaveBeenLastCalledWith(new Set(['tags']))
    stop()
  })

  it('passes on whether the feed is connected, and says it is not when it stops', () => {
    const { engine } = fakeEngine()
    const { api, emit } = accountApi()
    const connections: boolean[] = []
    let report: (connected: boolean) => void = () => {}
    const feed: ChangeFeed = {
      listen(_onChange, onConnection) {
        report = onConnection ?? (() => {})
        return () => {}
      },
    }
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
      onConnection: (connected) => connections.push(connected),
    })
    emit('ana@example.com')
    report(true)
    emit(null)
    expect(connections).toEqual([true, false])
    stop()
  })

  it('does not start a round after the user signed out or it was stopped', () => {
    const { engine, syncNow } = fakeEngine()
    const { api, emit } = accountApi()
    const { feed, state } = fakeFeed()
    const stop = startRealtime(engine, {
      account: createAccountStore(api, { getItem: () => null }),
      feed,
    })
    emit('ana@example.com')
    state.knock()
    emit(null)
    vi.advanceTimersByTime(5000)
    expect(syncNow).not.toHaveBeenCalled()

    emit('ana@example.com')
    state.knock()
    stop()
    vi.advanceTimersByTime(5000)
    expect(syncNow).not.toHaveBeenCalled()
  })
})

describe('createSupabaseChangeFeed', () => {
  function fakeClient(options: { token?: string | null; sessionFails?: boolean } = {}) {
    const order: string[] = []
    const handlers: Array<{ filter: { table: string }; callback: () => void }> = []
    let statusCallback: (status: string) => void = () => {}
    const channel = {
      on: vi.fn((_type: string, filter: { table: string }, callback: () => void) => {
        handlers.push({ filter, callback })
        return channel
      }),
      subscribe: vi.fn((callback: (status: string) => void) => {
        order.push('subscribe')
        statusCallback = callback
        return channel
      }),
    }
    const client = {
      auth: {
        getSession: vi.fn(async () => {
          if (options.sessionFails) throw new Error('no storage')
          const token = options.token === undefined ? 'user-token' : options.token
          return { data: { session: token ? { access_token: token } : null } }
        }),
      },
      realtime: {
        setAuth: vi.fn(async (token: string) => {
          order.push(`auth:${token}`)
        }),
      },
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(async () => 'ok'),
    }
    return {
      client: client as unknown as SupabaseClient,
      raw: client,
      handlers,
      order,
      status: (value: string) => statusCallback(value),
    }
  }

  async function ready() {
    await vi.advanceTimersByTimeAsync(0)
  }

  it('gives the connection the token of the user before it subscribes', async () => {
    const fake = fakeClient()
    createSupabaseChangeFeed(fake.client).listen(() => {})
    await ready()
    expect(fake.order).toEqual(['auth:user-token', 'subscribe'])
  })

  it('subscribes anyway when there is no session or it cannot be read', async () => {
    const without = fakeClient({ token: null })
    createSupabaseChangeFeed(without.client).listen(() => {})
    const broken = fakeClient({ sessionFails: true })
    createSupabaseChangeFeed(broken.client).listen(() => {})
    await ready()
    expect(without.order).toEqual(['subscribe'])
    expect(broken.order).toEqual(['subscribe'])
  })

  it('listens to the tables of the account, and to the marks of the notes deleted for good', async () => {
    const fake = fakeClient()
    createSupabaseChangeFeed(fake.client).listen(() => {})
    await ready()
    expect(fake.handlers.map((handler) => handler.filter.table)).toEqual([
      'notes',
      'folders',
      'images',
      'purged_notes',
      'pins',
      'note_subjects',
      'note_versions',
      'attachments',
      'tags',
      'schedules',
      'schedule_subjects',
    ])
  })

  it('knocks for each change', async () => {
    const fake = fakeClient()
    const onChange = vi.fn()
    createSupabaseChangeFeed(fake.client).listen(onChange)
    await ready()
    fake.handlers[1]?.callback()
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('knocks when the connection comes back, but not the first time it connects', async () => {
    const fake = fakeClient()
    const onChange = vi.fn()
    createSupabaseChangeFeed(fake.client).listen(onChange)
    await ready()

    fake.status('SUBSCRIBED')
    expect(onChange).not.toHaveBeenCalled()
    fake.status('CHANNEL_ERROR')
    fake.status('SUBSCRIBED')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('says whether it is connected', async () => {
    const fake = fakeClient()
    const onConnection = vi.fn()
    const stop = createSupabaseChangeFeed(fake.client).listen(() => {}, onConnection)
    await ready()

    fake.status('SUBSCRIBED')
    expect(onConnection).toHaveBeenLastCalledWith(true)
    fake.status('CHANNEL_ERROR')
    expect(onConnection).toHaveBeenLastCalledWith(false)
    fake.status('SUBSCRIBED')
    expect(onConnection).toHaveBeenLastCalledWith(true)
    stop()
    expect(onConnection).toHaveBeenLastCalledWith(false)
  })

  it('closes the channel when it stops listening', async () => {
    const fake = fakeClient()
    const stop = createSupabaseChangeFeed(fake.client).listen(() => {})
    await ready()
    stop()
    expect(fake.raw.removeChannel).toHaveBeenCalledTimes(1)
  })

  it('does not open a channel when it was stopped before the session was read', async () => {
    const fake = fakeClient()
    const stop = createSupabaseChangeFeed(fake.client).listen(() => {})
    stop()
    await ready()
    expect(fake.raw.channel).not.toHaveBeenCalled()
    expect(fake.raw.removeChannel).not.toHaveBeenCalled()
  })

  it('says so in the console when the connection fails, without stopping anything', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fake = fakeClient()
    createSupabaseChangeFeed(fake.client).listen(() => {})
    await ready()
    fake.status('CHANNEL_ERROR')
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })
})
