import type { AccountError } from './types'

export type AuthErrorLike = {
  name?: string
  message?: string
  code?: string
  status?: number
}

const BY_CODE: Record<string, AccountError> = {
  invalid_credentials: 'invalid-credentials',
  email_not_confirmed: 'email-not-confirmed',
  user_already_exists: 'user-exists',
  email_exists: 'user-exists',
  weak_password: 'weak-password',
  same_password: 'same-password',
  // Supabase answers the same for a wrong code and for one that expired.
  otp_expired: 'invalid-code',
  otp_disabled: 'invalid-code',
  over_request_rate_limit: 'rate-limited',
  over_email_send_rate_limit: 'rate-limited',
  over_sms_send_rate_limit: 'rate-limited',
  email_address_invalid: 'invalid-email',
  validation_failed: 'invalid-email',
}

export function mapAuthError(error: AuthErrorLike): AccountError {
  // The request did not reach the server: no internet.
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'offline'
  if (error.code && error.code in BY_CODE) return BY_CODE[error.code]
  if (error.status === 429) return 'rate-limited'
  return 'unknown'
}
