import { describe, expect, it } from 'vitest'
import {
  MIN_PASSWORD_LENGTH,
  isValidCode,
  isValidEmail,
  isValidPassword,
  normalizeCode,
  normalizeEmail,
} from './validate'

describe('email', () => {
  it('is trimmed and lower case', () => {
    expect(normalizeEmail('  Ana@Example.COM ')).toBe('ana@example.com')
  })

  it('accepts a normal address and refuses what is not one', () => {
    expect(isValidEmail('ana@example.com')).toBe(true)
    expect(isValidEmail(' ana.lopez+notes@mail.example.org ')).toBe(true)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('ana')).toBe(false)
    expect(isValidEmail('ana@')).toBe(false)
    expect(isValidEmail('@example.com')).toBe(false)
    expect(isValidEmail('ana@example')).toBe(false)
    expect(isValidEmail('an a@example.com')).toBe(false)
  })
})

describe('password', () => {
  it('needs the minimum length', () => {
    expect(isValidPassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBe(true)
    expect(isValidPassword('a'.repeat(MIN_PASSWORD_LENGTH - 1))).toBe(false)
    expect(isValidPassword('')).toBe(false)
  })

  it('counts spaces, which are allowed', () => {
    expect(isValidPassword('a b c d e')).toBe(true)
  })
})

describe('code', () => {
  it('is 6 to 10 digits, also when pasted with spaces', () => {
    expect(isValidCode('123456')).toBe(true)
    expect(isValidCode('08192807')).toBe(true)
    expect(isValidCode('1234567890')).toBe(true)
    expect(isValidCode(' 123 456 ')).toBe(true)
    expect(normalizeCode(' 123 456 ')).toBe('123456')
  })

  it('refuses anything else', () => {
    expect(isValidCode('12345')).toBe(false)
    expect(isValidCode('12345678901')).toBe(false)
    expect(isValidCode('12345a')).toBe(false)
    expect(isValidCode('')).toBe(false)
  })
})
