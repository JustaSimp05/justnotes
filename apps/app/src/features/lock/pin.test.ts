import { describe, expect, it } from 'vitest'
import { createPinRecord, isValidPin, verifyPin } from './pin'

// A low work factor keeps the tests fast; the real one is checked in its own test.
const FAST = { iterations: 1000 }

describe('isValidPin', () => {
  it.each(['1234', '000000', '12345678'])('accepts %s', (pin) => {
    expect(isValidPin(pin)).toBe(true)
  })

  it.each([
    ['too short', '123'],
    ['too long', '123456789'],
    ['letters', '12a4'],
    ['spaces', '12 34'],
    ['empty', ''],
    ['a sign', '+1234'],
    ['a new line after the digits', '1234\n'],
  ])('rejects a PIN that is %s', (_name, pin) => {
    expect(isValidPin(pin)).toBe(false)
  })
})

describe('createPinRecord and verifyPin', () => {
  it('accepts the PIN it was made from', async () => {
    const record = await createPinRecord('4821', FAST)
    expect(await verifyPin('4821', record)).toBe(true)
  })

  it('rejects another PIN', async () => {
    const record = await createPinRecord('4821', FAST)
    expect(await verifyPin('4822', record)).toBe(false)
    expect(await verifyPin('482', record)).toBe(false)
    expect(await verifyPin('', record)).toBe(false)
  })

  it('does not keep the PIN in what it saves', async () => {
    const record = await createPinRecord('4821', FAST)
    expect(JSON.stringify(record)).not.toContain('4821')
  })

  it('gives a different record each time for the same PIN, because the salt is random', async () => {
    const first = await createPinRecord('4821', FAST)
    const second = await createPinRecord('4821', FAST)
    expect(first.salt).not.toBe(second.salt)
    expect(first.hash).not.toBe(second.hash)
    // Both still open with the same PIN.
    expect(await verifyPin('4821', first)).toBe(true)
    expect(await verifyPin('4821', second)).toBe(true)
  })

  it('is the same for the same salt, so a record can be checked later', async () => {
    const salt = new Uint8Array(16).fill(7)
    const first = await createPinRecord('4821', { ...FAST, salt })
    const second = await createPinRecord('4821', { ...FAST, salt })
    expect(first).toEqual(second)
  })

  it('keeps the work factor with the record, so an old record still opens after it is raised', async () => {
    const record = await createPinRecord('4821', { iterations: 1500 })
    expect(record.iterations).toBe(1500)
    expect(await verifyPin('4821', record)).toBe(true)
  })

  it('uses the strong work factor when none is given', async () => {
    const record = await createPinRecord('4821')
    expect(record.iterations).toBeGreaterThanOrEqual(210_000)
    expect(await verifyPin('4821', record)).toBe(true)
  })

  it('refuses to make a record from a PIN that is not valid', async () => {
    await expect(createPinRecord('12', FAST)).rejects.toThrow()
    await expect(createPinRecord('abcd', FAST)).rejects.toThrow()
  })

  it('never matches a record that is broken', async () => {
    const good = await createPinRecord('4821', FAST)
    expect(await verifyPin('4821', { ...good, salt: '***not base64***' })).toBe(false)
    expect(await verifyPin('4821', { ...good, hash: '***not base64***' })).toBe(false)
    expect(await verifyPin('4821', { ...good, hash: good.hash.slice(4) })).toBe(false)
  })
})
