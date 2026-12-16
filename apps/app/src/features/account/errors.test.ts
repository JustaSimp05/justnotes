import { describe, expect, it } from 'vitest'
import { mapAuthError } from './errors'

describe('mapAuthError', () => {
  it.each([
    ['invalid_credentials', 'invalid-credentials'],
    ['email_not_confirmed', 'email-not-confirmed'],
    ['user_already_exists', 'user-exists'],
    ['email_exists', 'user-exists'],
    ['weak_password', 'weak-password'],
    ['otp_expired', 'invalid-code'],
    ['over_request_rate_limit', 'rate-limited'],
    ['over_email_send_rate_limit', 'rate-limited'],
    ['email_address_invalid', 'invalid-email'],
  ])('turns %s into %s', (code, reason) => {
    expect(mapAuthError({ code, message: 'x', status: 400 })).toBe(reason)
  })

  it('knows when there is no internet', () => {
    expect(mapAuthError({ name: 'AuthRetryableFetchError', message: 'x', status: 0 })).toBe(
      'offline',
    )
    expect(mapAuthError({ message: 'x', status: 0 })).toBe('offline')
  })

  it('knows a rate limit from the status alone', () => {
    expect(mapAuthError({ message: 'x', status: 429 })).toBe('rate-limited')
  })

  it('says unknown for what it does not know, without showing the message of the server', () => {
    expect(mapAuthError({ code: 'something_new', message: 'secret details', status: 500 })).toBe(
      'unknown',
    )
    expect(mapAuthError({ message: 'x' })).toBe('unknown')
  })
})
