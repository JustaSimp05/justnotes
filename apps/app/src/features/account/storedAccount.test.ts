import { describe, expect, it } from 'vitest'
import { ACCOUNT_STORAGE_KEY, readStoredEmail, readStoredUserId } from './storedAccount'

function storage(value: string | null) {
  return { getItem: (key: string) => (key === ACCOUNT_STORAGE_KEY ? value : null) }
}

describe('readStoredEmail', () => {
  it('reads the email of the saved session', () => {
    const session = JSON.stringify({
      access_token: 'a',
      user: { id: '1', email: 'ana@example.com' },
    })
    expect(readStoredEmail(storage(session))).toBe('ana@example.com')
  })

  it('is null when nobody is in', () => {
    expect(readStoredEmail(storage(null))).toBeNull()
  })

  it('is null for anything damaged, without breaking', () => {
    expect(readStoredEmail(storage('not json'))).toBeNull()
    expect(readStoredEmail(storage('null'))).toBeNull()
    expect(readStoredEmail(storage('{}'))).toBeNull()
    expect(readStoredEmail(storage(JSON.stringify({ user: {} })))).toBeNull()
    expect(readStoredEmail(storage(JSON.stringify({ user: { email: 5 } })))).toBeNull()
    expect(readStoredEmail(storage(JSON.stringify({ user: { email: '' } })))).toBeNull()
  })

  it('is null when the storage cannot be read', () => {
    expect(
      readStoredEmail({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBeNull()
  })

  it('uses a key of this app, so it does not mix with others', () => {
    expect(ACCOUNT_STORAGE_KEY).toBe('justnotes.account')
  })
})

describe('readStoredUserId', () => {
  const storageWith = (value: string | null) => ({ getItem: () => value })

  it('reads the id of the saved session, or nothing', () => {
    expect(readStoredUserId(storageWith(JSON.stringify({ user: { id: 'user-1' } })))).toBe('user-1')
    expect(readStoredUserId(storageWith(JSON.stringify({ user: {} })))).toBeNull()
    expect(readStoredUserId(storageWith(null))).toBeNull()
    expect(readStoredUserId(storageWith('not json'))).toBeNull()
  })
})
