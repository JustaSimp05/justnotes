// The PIN that locks the app. It is never kept as it was typed: what is kept is the result of
// PBKDF2 with SHA-256 over the PIN and a random salt, so reading the storage does not give the
// PIN back. A PIN of a few digits has few possibilities, so this keeps out whoever looks at the
// storage by chance, not someone who tries every PIN on a copy of it.

export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 8

// The work of PBKDF2. It is kept with each PIN, so it can be raised later and old PINs still work.
export const PIN_ITERATIONS = 210_000

const SALT_BYTES = 16
const HASH_BYTES = 32

export type PinRecord = {
  // Base64 of the random salt of this PIN.
  salt: string
  // Base64 of the derived key.
  hash: string
  iterations: number
}

// Keeps only the digits of what was typed, so a PIN is never written with anything else.
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '').slice(0, PIN_MAX_LENGTH)
}

// A PIN is only digits, between 4 and 8 of them.
export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin)
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(text: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

// Two lists of bytes are compared in the same time wherever they differ, so the time it takes
// does not tell how much of a guess was right.
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index]
  return difference === 0
}

// What to keep for a PIN. The salt comes from outside only so a test can fix it.
export async function createPinRecord(
  pin: string,
  options: { iterations?: number; salt?: Uint8Array } = {},
): Promise<PinRecord> {
  if (!isValidPin(pin)) {
    throw new Error(`A PIN is ${PIN_MIN_LENGTH} to ${PIN_MAX_LENGTH} digits`)
  }
  const iterations = options.iterations ?? PIN_ITERATIONS
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(pin, salt, iterations)
  return { salt: toBase64(salt), hash: toBase64(hash), iterations }
}

// Whether what was typed is the PIN of the record. A record that is broken never matches.
export async function verifyPin(pin: string, record: PinRecord): Promise<boolean> {
  if (!isValidPin(pin)) return false
  const salt = fromBase64(record.salt)
  const expected = fromBase64(record.hash)
  if (!salt || !expected) return false
  const actual = await derive(pin, salt, record.iterations)
  return sameBytes(actual, expected)
}
