import { describe, expect, it } from 'vitest'
import { isSecretKey, readAccountConfig } from './config'

// A key like the ones of Supabase: three parts, the middle one says the role.
function jwt(role: string): string {
  const payload = btoa(JSON.stringify({ role })).replace(/=+$/, '')
  return `aaa.${payload}.bbb`
}

describe('isSecretKey', () => {
  it('refuses the new secret keys', () => {
    expect(isSecretKey('sb_secret_abc123')).toBe(true)
  })

  it('refuses the old service_role key', () => {
    expect(isSecretKey(jwt('service_role'))).toBe(true)
  })

  it('accepts the public keys', () => {
    expect(isSecretKey(jwt('anon'))).toBe(false)
    expect(isSecretKey('sb_publishable_abc123')).toBe(false)
  })

  it('does not break on something that is not a key', () => {
    expect(isSecretKey('')).toBe(false)
    expect(isSecretKey('a.@@@.b')).toBe(false)
    expect(isSecretKey('a.bm90LWpzb24.b')).toBe(false)
  })
})

describe('readAccountConfig', () => {
  const url = 'https://abc.supabase.co'

  it('reads the address and the public key', () => {
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwt('anon') }),
    ).toEqual({ url, anonKey: jwt('anon') })
  })

  it('trims spaces and the slash at the end', () => {
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: ` ${url}/ `, VITE_SUPABASE_ANON_KEY: ' key ' }),
    ).toEqual({ url, anonKey: 'key' })
  })

  it('is null when something is missing, so the app works without accounts', () => {
    expect(readAccountConfig({})).toBeNull()
    expect(readAccountConfig({ VITE_SUPABASE_URL: url })).toBeNull()
    expect(readAccountConfig({ VITE_SUPABASE_ANON_KEY: 'key' })).toBeNull()
    expect(readAccountConfig({ VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' })).toBeNull()
  })

  it('refuses an address that is not a web address', () => {
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toBeNull()
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: 'ftp://x.co', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toBeNull()
  })

  it('refuses plain http, except for a Supabase on this same computer', () => {
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: 'http://abc.co', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toBeNull()
    expect(
      readAccountConfig({
        VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
        VITE_SUPABASE_ANON_KEY: 'k',
      }),
    ).not.toBeNull()
    expect(
      readAccountConfig({
        VITE_SUPABASE_URL: 'http://localhost:54321',
        VITE_SUPABASE_ANON_KEY: 'k',
      }),
    ).not.toBeNull()
  })

  it('refuses a secret key, so it never goes into the app', () => {
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwt('service_role') }),
    ).toBeNull()
    expect(
      readAccountConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: 'sb_secret_x' }),
    ).toBeNull()
  })
})
