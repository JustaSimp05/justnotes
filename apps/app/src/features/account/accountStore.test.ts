import { describe, expect, it, vi } from 'vitest'
import { createAccountStore } from './accountStore'
import { ACCOUNT_STORAGE_KEY } from './storedAccount'
import type { AccountApi } from './types'

function storage(email: string | null) {
  const value = email === null ? null : JSON.stringify({ user: { email } })
  return { getItem: (key: string) => (key === ACCOUNT_STORAGE_KEY ? value : null) }
}

function fakeApi(overrides: Partial<AccountApi> = {}) {
  let listener: ((email: string | null) => void) | null = null
  const api: AccountApi = {
    onChange: vi.fn((callback) => {
      listener = callback
      return () => {}
    }),
    signUp: vi.fn().mockResolvedValue({ ok: true, needsCode: true }),
    confirmSignUp: vi.fn().mockResolvedValue({ ok: true }),
    resendCode: vi.fn().mockResolvedValue({ ok: true }),
    signIn: vi.fn().mockResolvedValue({ ok: true }),
    signOut: vi.fn().mockResolvedValue({ ok: true }),
    changePassword: vi.fn().mockResolvedValue({ ok: true }),
    updateName: vi.fn().mockResolvedValue({ ok: true }),
    requestEmailChange: vi.fn().mockResolvedValue({ ok: true }),
    confirmEmailChange: vi.fn().mockResolvedValue({ ok: true, done: true }),
    requestPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
    resetPassword: vi.fn().mockResolvedValue({ ok: true }),
    ...overrides,
  }
  return { api, emit: (email: string | null) => listener?.(email) }
}

describe('the starting state', () => {
  it('is unavailable when the app has no accounts set up', () => {
    const store = createAccountStore(null, storage('ana@example.com'))
    expect(store.getSnapshot()).toEqual({ status: 'unavailable', email: null })
  })

  it('is signed out when nobody is saved', () => {
    const store = createAccountStore(fakeApi().api, storage(null))
    expect(store.getSnapshot()).toEqual({ status: 'signedOut', email: null })
  })

  it('knows the user from what is saved on the device, with no internet', () => {
    const { api } = fakeApi()
    const store = createAccountStore(api, storage('ana@example.com'))
    expect(store.getSnapshot()).toEqual({ status: 'signedIn', email: 'ana@example.com' })
    expect(api.signIn).not.toHaveBeenCalled()
  })
})

describe('changes of the account', () => {
  it('follows the service when the user comes in and goes out', () => {
    const { api, emit } = fakeApi()
    const store = createAccountStore(api, storage(null))
    const listener = vi.fn()
    store.subscribe(listener)
    emit('ana@example.com')
    expect(store.getSnapshot()).toEqual({ status: 'signedIn', email: 'ana@example.com' })
    emit(null)
    expect(store.getSnapshot()).toEqual({ status: 'signedOut', email: null })
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('keeps the same snapshot object when nothing changed, as React needs', () => {
    const { api, emit } = fakeApi()
    const store = createAccountStore(api, storage('ana@example.com'))
    const before = store.getSnapshot()
    const listener = vi.fn()
    store.subscribe(listener)
    emit('ana@example.com')
    expect(store.getSnapshot()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops telling a listener that unsubscribed', () => {
    const { api, emit } = fakeApi()
    const store = createAccountStore(api, storage(null))
    const listener = vi.fn()
    store.subscribe(listener)()
    emit('ana@example.com')
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('checks on the device, before anything is sent', () => {
  it('does not send a wrong email, a short password or a bad code', async () => {
    const { api } = fakeApi()
    const store = createAccountStore(api, storage(null))
    expect(await store.signUp('nope', 'long-enough')).toEqual({
      ok: false,
      reason: 'invalid-email',
    })
    expect(await store.signUp('a@b.co', 'short')).toEqual({ ok: false, reason: 'weak-password' })
    expect(await store.confirmSignUp('a@b.co', '12')).toEqual({ ok: false, reason: 'invalid-code' })
    expect(await store.resendCode('nope')).toEqual({ ok: false, reason: 'invalid-email' })
    expect(await store.signIn('nope', 'x')).toEqual({ ok: false, reason: 'invalid-email' })
    expect(await store.signIn('a@b.co', '')).toEqual({ ok: false, reason: 'invalid-credentials' })
    expect(await store.requestPasswordReset('nope')).toEqual({ ok: false, reason: 'invalid-email' })
    expect(await store.resetPassword('a@b.co', 'abc', 'long-enough')).toEqual({
      ok: false,
      reason: 'invalid-code',
    })
    expect(await store.resetPassword('a@b.co', '123456', 'short')).toEqual({
      ok: false,
      reason: 'weak-password',
    })
    expect(api.signUp).not.toHaveBeenCalled()
    expect(api.confirmSignUp).not.toHaveBeenCalled()
    expect(api.signIn).not.toHaveBeenCalled()
    expect(api.resetPassword).not.toHaveBeenCalled()
  })

  it('lets an old account with a short password sign in', async () => {
    const { api } = fakeApi()
    const store = createAccountStore(api, storage(null))
    expect(await store.signIn('a@b.co', 'abc')).toEqual({ ok: true })
    expect(api.signIn).toHaveBeenCalledWith('a@b.co', 'abc')
  })
})

describe('the calls', () => {
  it('passes what the service answers', async () => {
    const { api } = fakeApi()
    const store = createAccountStore(api, storage(null))
    expect(await store.signUp('a@b.co', 'long-enough')).toEqual({ ok: true, needsCode: true })
    expect(await store.confirmSignUp('a@b.co', '123456')).toEqual({ ok: true })
    expect(await store.requestPasswordReset('a@b.co')).toEqual({ ok: true })
    expect(await store.resetPassword('a@b.co', '123456', 'long-enough')).toEqual({ ok: true })
  })

  it('passes a failure of the service', async () => {
    const { api } = fakeApi({
      signIn: vi.fn().mockResolvedValue({ ok: false, reason: 'invalid-credentials' }),
    })
    const store = createAccountStore(api, storage(null))
    expect(await store.signIn('a@b.co', 'wrong')).toEqual({
      ok: false,
      reason: 'invalid-credentials',
    })
  })

  it('says offline when the call itself breaks, and does not throw', async () => {
    const { api } = fakeApi({ signIn: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) })
    const store = createAccountStore(api, storage(null))
    expect(await store.signIn('a@b.co', 'pass')).toEqual({ ok: false, reason: 'offline' })
  })

  it('does nothing when there are no accounts set up', async () => {
    const store = createAccountStore(null, storage(null))
    expect(await store.signIn('a@b.co', 'pass')).toEqual({ ok: false, reason: 'unknown' })
  })
})

describe('signing out', () => {
  it('leaves the user out', async () => {
    const { api } = fakeApi()
    const store = createAccountStore(api, storage('ana@example.com'))
    expect(await store.signOut()).toEqual({ ok: true })
    expect(store.getSnapshot()).toEqual({ status: 'signedOut', email: null })
  })

  it('works with no internet: the user is out on this device anyway', async () => {
    const { api } = fakeApi({
      signOut: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    })
    const store = createAccountStore(api, storage('ana@example.com'))
    expect(await store.signOut()).toEqual({ ok: true })
    expect(store.getSnapshot()).toEqual({ status: 'signedOut', email: null })
  })
})

describe('changing the password', () => {
  function signedIn() {
    const changePassword = vi.fn().mockResolvedValue({ ok: true })
    const api = { onChange: () => () => {}, changePassword } as unknown as AccountApi
    const store = createAccountStore(api, {
      getItem: () => JSON.stringify({ user: { email: 'ana@example.com' } }),
    })
    return { store, changePassword }
  }

  it('uses the email of the account that is in', async () => {
    const { store, changePassword } = signedIn()
    expect(await store.changePassword('old-secret', 'new-secret')).toEqual({ ok: true })
    expect(changePassword).toHaveBeenCalledWith('ana@example.com', 'old-secret', 'new-secret')
  })

  it('sends nothing when a password is missing, too short or the same', async () => {
    const { store, changePassword } = signedIn()
    expect(await store.changePassword('', 'new-secret')).toMatchObject({
      reason: 'invalid-credentials',
    })
    expect(await store.changePassword('old-secret', 'short')).toMatchObject({
      reason: 'weak-password',
    })
    expect(await store.changePassword('old-secret', 'old-secret')).toMatchObject({
      reason: 'same-password',
    })
    expect(changePassword).not.toHaveBeenCalled()
  })
})

describe('changing the email', () => {
  it('sends nothing for an email that is wrong or already the one of the account', async () => {
    const requestEmailChange = vi.fn().mockResolvedValue({ ok: true })
    const api = { onChange: () => () => {}, requestEmailChange } as unknown as AccountApi
    const store = createAccountStore(api, {
      getItem: () => JSON.stringify({ user: { email: 'ana@example.com' } }),
    })
    expect(await store.requestEmailChange('secret-pass', 'nope')).toMatchObject({
      reason: 'invalid-email',
    })
    expect(await store.requestEmailChange('secret-pass', ' Ana@Example.com ')).toMatchObject({
      reason: 'same-email',
    })
    expect(requestEmailChange).not.toHaveBeenCalled()
    expect(await store.requestEmailChange('secret-pass', 'new@example.com')).toEqual({ ok: true })
  })
})

describe('the name of the person', () => {
  const saved = JSON.stringify({
    user: { email: 'ana@example.com', user_metadata: { display_name: 'Ana' } },
  })

  it('is read from the saved session, so it shows without internet, and goes with the account', async () => {
    const api = {
      onChange: () => () => {},
      signOut: vi.fn().mockResolvedValue({ ok: true }),
    } as unknown as AccountApi
    const store = createAccountStore(api, { getItem: () => saved })
    expect(store.getSnapshot().name).toBe('Ana')
    await store.signOut()
    expect(store.getSnapshot().name).toBeUndefined()
  })
})
