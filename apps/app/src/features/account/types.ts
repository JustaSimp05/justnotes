// Why something about the account did not work. The screen turns each one into a sentence.
export type AccountError =
  | 'invalid-email'
  | 'weak-password'
  // The new password is the one the account already has.
  | 'same-password'
  // The new email is the one the account already has.
  | 'same-email'
  | 'invalid-credentials'
  | 'email-not-confirmed'
  | 'user-exists'
  | 'invalid-code'
  | 'rate-limited'
  // No connection. Everything else in the app keeps working.
  | 'offline'
  | 'unknown'

export type Failure = { ok: false; reason: AccountError }
export type Done = { ok: true } | Failure
// After signing up: with the confirmation of the email, a code is needed. Without it, the user is
// already in.
export type SignUpResult = { ok: true; needsCode: boolean } | Failure

// After a code of a change of email: `done` is false while the code of the other address is still
// missing.
export type EmailCodeResult = { ok: true; done: boolean } | Failure

// The calls to the service of accounts. The store only knows this, so tests can use a fake one.
export type AccountApi = {
  // Tells when the account changes: the email of the user that is in, or null when none is.
  // The name is left out when the user has none.
  onChange: (listener: (email: string | null, name?: string) => void) => () => void
  signUp: (email: string, password: string) => Promise<SignUpResult>
  confirmSignUp: (email: string, code: string) => Promise<Done>
  resendCode: (email: string) => Promise<Done>
  signIn: (email: string, password: string) => Promise<Done>
  signOut: () => Promise<Done>
  requestPasswordReset: (email: string) => Promise<Done>
  resetPassword: (email: string, code: string, password: string) => Promise<Done>
  // For the user that is in. The current password is checked first.
  changePassword: (email: string, current: string, password: string) => Promise<Done>
  // An empty name takes it away.
  updateName: (name: string) => Promise<Done>
  // Asks to change the email of the user that is in. Codes are sent by email.
  requestEmailChange: (email: string, password: string, newEmail: string) => Promise<Done>
  // The code that arrived at `address`, the current email or the new one.
  confirmEmailChange: (address: string, code: string) => Promise<EmailCodeResult>
}
