import type { SupabaseClient } from '@supabase/supabase-js'
import { mapAuthError } from './errors'
import { NAME_KEY, nameFromMetadata } from './profile'
import type { AuthErrorLike } from './errors'
import { normalizeCode, normalizeEmail } from './validate'
import type { AccountApi, Done, Failure } from './types'

// The part of the client of Supabase that accounts use.
export type AuthClient = Pick<
  SupabaseClient['auth'],
  | 'signUp'
  | 'verifyOtp'
  | 'resend'
  | 'signInWithPassword'
  | 'signOut'
  | 'resetPasswordForEmail'
  | 'updateUser'
  | 'onAuthStateChange'
>

// Only these events say who is in. The first one (INITIAL_SESSION) is left out on purpose: when
// there is no internet and the saved session cannot be renewed yet, it comes empty, and that
// must not look like the user signed out.
const EVENTS_THAT_CHANGE_THE_USER = ['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED', 'TOKEN_REFRESHED']

function fail(error: AuthErrorLike): Failure {
  return { ok: false, reason: mapAuthError(error) }
}

export function createSupabaseApi(auth: AuthClient): AccountApi {
  return {
    onChange(listener) {
      const { data } = auth.onAuthStateChange((event, session) => {
        if (!EVENTS_THAT_CHANGE_THE_USER.includes(event)) return
        const email = session?.user.email ?? null
        const name = nameFromMetadata(session?.user.user_metadata)
        if (name === null) listener(email)
        else listener(email, name)
      })
      return () => data.subscription.unsubscribe()
    },

    async signUp(email, password) {
      const { data, error } = await auth.signUp({ email: normalizeEmail(email), password })
      if (error) return fail(error)
      // With the confirmation of the email on, Supabase does not say that an address is already
      // in use (so nobody can find out who has an account): it answers as if it worked, but the
      // user has no identities and no code is ever sent.
      if (data.user && data.user.identities?.length === 0) {
        return { ok: false, reason: 'user-exists' }
      }
      return { ok: true, needsCode: data.session === null }
    },

    async confirmSignUp(email, code) {
      const { error } = await auth.verifyOtp({
        email: normalizeEmail(email),
        token: normalizeCode(code),
        type: 'signup',
      })
      return error ? fail(error) : { ok: true }
    },

    async resendCode(email) {
      const { error } = await auth.resend({ type: 'signup', email: normalizeEmail(email) })
      return error ? fail(error) : { ok: true }
    },

    async signIn(email, password) {
      const { error } = await auth.signInWithPassword({ email: normalizeEmail(email), password })
      return error ? fail(error) : { ok: true }
    },

    async signOut(): Promise<Done> {
      // Only on this device: the other devices of the user stay in.
      const { error } = await auth.signOut({ scope: 'local' })
      return error ? fail(error) : { ok: true }
    },

    async requestPasswordReset(email) {
      const { error } = await auth.resetPasswordForEmail(normalizeEmail(email))
      return error ? fail(error) : { ok: true }
    },

    async resetPassword(email, code, password) {
      const verified = await auth.verifyOtp({
        email: normalizeEmail(email),
        token: normalizeCode(code),
        type: 'recovery',
      })
      if (verified.error) return fail(verified.error)
      const { error } = await auth.updateUser({ password })
      return error ? fail(error) : { ok: true }
    },

    async changePassword(email, current, password) {
      // Someone who finds the app open must not be able to take the account: entering again with
      // the current password proves who is asking.
      const entered = await auth.signInWithPassword({
        email: normalizeEmail(email),
        password: current,
      })
      if (entered.error) return fail(entered.error)
      const { error } = await auth.updateUser({ password })
      return error ? fail(error) : { ok: true }
    },

    async updateName(name) {
      const { error } = await auth.updateUser({ data: { [NAME_KEY]: name } })
      return error ? fail(error) : { ok: true }
    },

    async requestEmailChange(email, password, newEmail) {
      const entered = await auth.signInWithPassword({ email: normalizeEmail(email), password })
      if (entered.error) return fail(entered.error)
      const { error } = await auth.updateUser({ email: normalizeEmail(newEmail) })
      return error ? fail(error) : { ok: true }
    },

    async confirmEmailChange(address, code) {
      const { data, error } = await auth.verifyOtp({
        email: normalizeEmail(address),
        token: normalizeCode(code),
        type: 'email_change',
      })
      if (error) return fail(error)
      // Supabase can ask for a code from each address: there is no session until both arrived.
      return { ok: true, done: data.session !== null }
    },
  }
}
