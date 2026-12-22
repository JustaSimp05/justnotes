import { isValidCode, isValidEmail, isValidPassword, normalizeEmail } from './validate'
import { cleanName } from './profile'
import { readStoredEmail, readStoredName, readStoredUserId } from './storedAccount'
import type { AccountStorage } from './storedAccount'
import type { AccountApi, AccountError, Done, EmailCodeResult, SignUpResult } from './types'

// 'unavailable': the app has no service of accounts set up, so there is nothing to show.
export type AccountStatus = 'unavailable' | 'signedOut' | 'signedIn'

export type AccountSnapshot = {
  status: AccountStatus
  // The email of the user that is in.
  email: string | null
  // Left out when the user has no name.
  name?: string
}

export type AccountStore = {
  // The same object until something changes, as React needs.
  getSnapshot: () => AccountSnapshot
  // The id of the account that is in, or null when it is not known.
  getUserId: () => string | null
  subscribe: (listener: () => void) => () => void
  signUp: (email: string, password: string) => Promise<SignUpResult>
  confirmSignUp: (email: string, code: string) => Promise<Done>
  resendCode: (email: string) => Promise<Done>
  signIn: (email: string, password: string) => Promise<Done>
  signOut: () => Promise<Done>
  requestPasswordReset: (email: string) => Promise<Done>
  resetPassword: (email: string, code: string, password: string) => Promise<Done>
  changePassword: (current: string, password: string) => Promise<Done>
  updateName: (name: string) => Promise<Done>
  requestEmailChange: (password: string, newEmail: string) => Promise<Done>
  confirmEmailChange: (address: string, code: string) => Promise<EmailCodeResult>
}

function failure(reason: AccountError): { ok: false; reason: AccountError } {
  return { ok: false, reason }
}

// `api` is null when the app has no accounts set up. Then it never asks for anything.
export function createAccountStore(api: AccountApi | null, storage: AccountStorage): AccountStore {
  const email = api ? readStoredEmail(storage) : null
  let snapshot: AccountSnapshot = {
    status: api === null ? 'unavailable' : email === null ? 'signedOut' : 'signedIn',
    email,
  }
  const storedName = email === null ? null : readStoredName(storage)
  if (storedName !== null) snapshot.name = storedName
  const listeners = new Set<() => void>()

  function update(next: AccountSnapshot) {
    const same =
      next.status === snapshot.status &&
      next.email === snapshot.email &&
      next.name === snapshot.name
    if (same) return
    snapshot = next
    listeners.forEach((listener) => listener())
  }

  api?.onChange((current, name) =>
    update({
      status: current === null ? 'signedOut' : 'signedIn',
      email: current,
      ...(current !== null && name !== undefined ? { name } : {}),
    }),
  )

  // A call that needs accounts. Without them it says so instead of failing in a strange way.
  async function call<T extends Done | SignUpResult | EmailCodeResult>(
    run: (api: AccountApi) => Promise<T>,
  ) {
    if (api === null) return failure('unknown') as T
    try {
      return await run(api)
    } catch {
      // The service of accounts is not reachable. Nothing else in the app depends on it.
      return failure('offline') as T
    }
  }

  return {
    getSnapshot: () => snapshot,
    getUserId: () => (snapshot.email === null ? null : readStoredUserId(storage)),
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    signUp: async (email, password) => {
      if (!isValidEmail(email)) return failure('invalid-email')
      if (!isValidPassword(password)) return failure('weak-password')
      return call((service) => service.signUp(email, password))
    },
    confirmSignUp: async (email, code) => {
      if (!isValidCode(code)) return failure('invalid-code')
      return call((service) => service.confirmSignUp(email, code))
    },
    resendCode: async (email) => {
      if (!isValidEmail(email)) return failure('invalid-email')
      return call((service) => service.resendCode(email))
    },
    signIn: async (email, password) => {
      if (!isValidEmail(email)) return failure('invalid-email')
      // Not checked for length: an account made with an older rule must still be able to enter.
      if (password === '') return failure('invalid-credentials')
      return call((service) => service.signIn(email, password))
    },
    signOut: async () => {
      const result = await call((service) => service.signOut())
      // Signing out always works on this device, with or without internet.
      update({ status: 'signedOut', email: null })
      return result.ok || result.reason === 'offline' ? { ok: true } : result
    },
    requestPasswordReset: async (email) => {
      if (!isValidEmail(email)) return failure('invalid-email')
      return call((service) => service.requestPasswordReset(email))
    },
    resetPassword: async (email, code, password) => {
      if (!isValidCode(code)) return failure('invalid-code')
      if (!isValidPassword(password)) return failure('weak-password')
      return call((service) => service.resetPassword(email, code, password))
    },
    changePassword: async (current, password) => {
      const { email } = snapshot
      if (email === null) return failure('unknown')
      if (current === '') return failure('invalid-credentials')
      if (!isValidPassword(password)) return failure('weak-password')
      if (password === current) return failure('same-password')
      return call((service) => service.changePassword(email, current, password))
    },
    updateName: async (name) => {
      if (snapshot.email === null) return failure('unknown')
      const clean = cleanName(name)
      const result = await call((service) => service.updateName(clean))
      if (result.ok && snapshot.email !== null) {
        const { status, email } = snapshot
        update({ status, email, ...(clean ? { name: clean } : {}) })
      }
      return result
    },
    requestEmailChange: async (password, newEmail) => {
      const { email } = snapshot
      if (email === null) return failure('unknown')
      if (!isValidEmail(newEmail)) return failure('invalid-email')
      if (normalizeEmail(newEmail) === normalizeEmail(email)) return failure('same-email')
      if (password === '') return failure('invalid-credentials')
      return call((service) => service.requestEmailChange(email, password, newEmail))
    },
    confirmEmailChange: async (address, code) => {
      if (!isValidCode(code)) return failure('invalid-code')
      return call((service) => service.confirmEmailChange(address, code))
    },
  }
}
