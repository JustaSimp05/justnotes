// Checks done on the device before anything is sent, so a typo gets an answer at once and works
// offline.

export const MIN_PASSWORD_LENGTH = 8
// The code of the email is only digits. Supabase lets each project choose its length, from 6 to
// 10 (the default is 8 today), so any of those is accepted and the server tells if it is right.
export const MIN_CODE_LENGTH = 6
export const MAX_CODE_LENGTH = 10

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH
}

// Spaces are allowed when it is pasted from the email.
export function normalizeCode(code: string): string {
  return code.replace(/\s+/g, '')
}

export function isValidCode(code: string): boolean {
  return new RegExp(`^\\d{${MIN_CODE_LENGTH},${MAX_CODE_LENGTH}}$`).test(normalizeCode(code))
}
