import { describe, expect, it, vi } from 'vitest'
import { createSupabaseApi } from './supabaseApi'
import type { AuthClient } from './supabaseApi'

type Listener = (event: string, session: { user: { email: string } } | null) => void

function fakeAuth(overrides: Record<string, unknown> = {}) {
  let listener: Listener | null = null
  const unsubscribe = vi.fn()
  const auth = {
    signUp: vi
      .fn()
      .mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null }),
    verifyOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
    onAuthStateChange: vi.fn((callback: Listener) => {
      listener = callback
      return { data: { subscription: { unsubscribe } } }
    }),
    ...overrides,
  }
  return {
    auth: auth as unknown as AuthClient & typeof auth,
    emit: (...a: Parameters<Listener>) => listener?.(...a),
    unsubscribe,
  }
}

describe('signUp', () => {
  it('sends the email in lower case and asks for the code when there is no session', async () => {
    const { auth } = fakeAuth()
    const result = await createSupabaseApi(auth).signUp(' Ana@Example.com ', 'secret-pass')
    expect(auth.signUp).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'secret-pass' })
    expect(result).toEqual({ ok: true, needsCode: true })
  })

  it('does not ask for a code when the user is already in', async () => {
    const { auth } = fakeAuth({
      signUp: vi
        .fn()
        .mockResolvedValue({ data: { user: { identities: [{}] }, session: {} }, error: null }),
    })
    expect(await createSupabaseApi(auth).signUp('a@b.co', 'secret-pass')).toEqual({
      ok: true,
      needsCode: false,
    })
  })

  it('knows an address that already has an account, which Supabase hides as a success', async () => {
    const { auth } = fakeAuth({
      signUp: vi
        .fn()
        .mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null }),
    })
    expect(await createSupabaseApi(auth).signUp('a@b.co', 'secret-pass')).toEqual({
      ok: false,
      reason: 'user-exists',
    })
  })

  it('turns an error of the service into a reason', async () => {
    const { auth } = fakeAuth({
      signUp: vi.fn().mockResolvedValue({
        data: { user: null, session: null },
        error: { code: 'weak_password', status: 422, message: 'x' },
      }),
    })
    expect(await createSupabaseApi(auth).signUp('a@b.co', 'secret-pass')).toEqual({
      ok: false,
      reason: 'weak-password',
    })
  })
})

describe('the other calls', () => {
  it('confirms the signup with the code, with no spaces', async () => {
    const { auth } = fakeAuth()
    expect(await createSupabaseApi(auth).confirmSignUp('A@b.co', '123 456')).toEqual({ ok: true })
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      token: '123456',
      type: 'signup',
    })
  })

  it('sends the code again', async () => {
    const { auth } = fakeAuth()
    await createSupabaseApi(auth).resendCode('A@b.co')
    expect(auth.resend).toHaveBeenCalledWith({ type: 'signup', email: 'a@b.co' })
  })

  it('signs in with the password as it was written', async () => {
    const { auth } = fakeAuth()
    await createSupabaseApi(auth).signIn('A@b.co', '  Pass word ')
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: '  Pass word ',
    })
  })

  it('signs out only on this device', async () => {
    const { auth } = fakeAuth()
    await createSupabaseApi(auth).signOut()
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('asks for the code to change the password', async () => {
    const { auth } = fakeAuth()
    await createSupabaseApi(auth).requestPasswordReset('A@b.co')
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.co')
  })

  it('changes the password after checking the code, in this order', async () => {
    const { auth } = fakeAuth()
    const result = await createSupabaseApi(auth).resetPassword(
      'A@b.co',
      '123456',
      'new-secret-pass',
    )
    expect(result).toEqual({ ok: true })
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      token: '123456',
      type: 'recovery',
    })
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-secret-pass' })
    expect(auth.verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(
      auth.updateUser.mock.invocationCallOrder[0],
    )
  })

  it('does not change the password when the code is wrong', async () => {
    const { auth } = fakeAuth({
      verifyOtp: vi
        .fn()
        .mockResolvedValue({ data: {}, error: { code: 'otp_expired', status: 403, message: 'x' } }),
    })
    expect(
      await createSupabaseApi(auth).resetPassword('a@b.co', '123456', 'new-secret-pass'),
    ).toEqual({
      ok: false,
      reason: 'invalid-code',
    })
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('says offline when the request does not reach the server', async () => {
    const { auth } = fakeAuth({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: {},
        error: { name: 'AuthRetryableFetchError', status: 0, message: 'x' },
      }),
    })
    expect(await createSupabaseApi(auth).signIn('a@b.co', 'pass')).toEqual({
      ok: false,
      reason: 'offline',
    })
  })
})

describe('onChange', () => {
  it('tells the email when the user comes in and null when the user goes out', () => {
    const { auth, emit } = fakeAuth()
    const listener = vi.fn()
    createSupabaseApi(auth).onChange(listener)
    emit('SIGNED_IN', { user: { email: 'ana@example.com' } })
    emit('SIGNED_OUT', null)
    expect(listener.mock.calls).toEqual([['ana@example.com'], [null]])
  })

  it('does not take the empty first answer for a sign out, so the user stays in offline', () => {
    const { auth, emit } = fakeAuth()
    const listener = vi.fn()
    createSupabaseApi(auth).onChange(listener)
    emit('INITIAL_SESSION', null)
    emit('PASSWORD_RECOVERY', null)
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops listening when asked', () => {
    const { auth, unsubscribe } = fakeAuth()
    createSupabaseApi(auth).onChange(vi.fn())()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})

describe('changing the password', () => {
  it('enters with the current password before saving the new one', async () => {
    const { auth } = fakeAuth()
    const result = await createSupabaseApi(auth).changePassword('A@b.co', 'old-one', 'new-one-1')
    expect(result).toEqual({ ok: true })
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.co', password: 'old-one' })
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-one-1' })
  })

  it('changes nothing when the current password is wrong', async () => {
    const { auth } = fakeAuth({
      signInWithPassword: vi
        .fn()
        .mockResolvedValue({ data: {}, error: { code: 'invalid_credentials' } }),
    })
    const result = await createSupabaseApi(auth).changePassword('a@b.co', 'bad', 'new-one-1')
    expect(result).toEqual({ ok: false, reason: 'invalid-credentials' })
    expect(auth.updateUser).not.toHaveBeenCalled()
  })
})

describe('changing the email', () => {
  it('asks for it only after the password is checked', async () => {
    const { auth } = fakeAuth()
    await createSupabaseApi(auth).requestEmailChange('a@b.co', 'secret', ' New@B.co ')
    expect(auth.updateUser).toHaveBeenCalledWith({ email: 'new@b.co' })

    const wrong = fakeAuth({
      signInWithPassword: vi
        .fn()
        .mockResolvedValue({ data: {}, error: { code: 'invalid_credentials' } }),
    })
    await createSupabaseApi(wrong.auth).requestEmailChange('a@b.co', 'bad', 'new@b.co')
    expect(wrong.auth.updateUser).not.toHaveBeenCalled()
  })

  it('is done only once there is a session', async () => {
    const waiting = fakeAuth({
      verifyOtp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    })
    expect(await createSupabaseApi(waiting.auth).confirmEmailChange('A@b.co', '123 456')).toEqual({
      ok: true,
      done: false,
    })
    expect(waiting.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      token: '123456',
      type: 'email_change',
    })

    const complete = fakeAuth({
      verifyOtp: vi.fn().mockResolvedValue({ data: { session: {} }, error: null }),
    })
    expect(await createSupabaseApi(complete.auth).confirmEmailChange('a@b.co', '123456')).toEqual({
      ok: true,
      done: true,
    })
  })
})

describe('the name of the person', () => {
  it('is saved in the account and comes with its changes', async () => {
    const { auth, emit } = fakeAuth()
    const listener = vi.fn()
    const api = createSupabaseApi(auth)
    api.onChange(listener)
    await api.updateName('Ana')
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { display_name: 'Ana' } })
    emit('USER_UPDATED', {
      user: { email: 'ana@example.com', user_metadata: { display_name: 'Ana' } },
    } as never)
    expect(listener).toHaveBeenCalledWith('ana@example.com', 'Ana')
  })
})
