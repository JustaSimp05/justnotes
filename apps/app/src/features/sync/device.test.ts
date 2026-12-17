import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import {
  MAX_DEVICE_NAME_LENGTH,
  cleanDeviceName,
  defaultDeviceName,
  getDeviceId,
  getDeviceName,
  setDeviceName,
} from './device'

beforeEach(async () => {
  await db.syncState.clear()
})

describe('defaultDeviceName', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Windows',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      'Android',
    ],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'iPhone'],
    ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'iPad'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 'Mac'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', 'Linux'],
    ['something else', 'Device'],
    ['', 'Device'],
  ])('names %s as %s', (userAgent, name) => {
    expect(defaultDeviceName(userAgent)).toBe(name)
  })
})

describe('cleanDeviceName', () => {
  it('makes it one line with no extra spaces', () => {
    expect(cleanDeviceName('  My   laptop \n at home ')).toBe('My laptop at home')
  })

  it('cuts it to the limit without breaking a character', () => {
    const long = '😀'.repeat(MAX_DEVICE_NAME_LENGTH + 5)
    expect(Array.from(cleanDeviceName(long))).toHaveLength(MAX_DEVICE_NAME_LENGTH)
  })

  it('is empty for only spaces', () => {
    expect(cleanDeviceName('   ')).toBe('')
  })
})

describe('getDeviceId', () => {
  it('makes an id the first time and always gives the same one after', async () => {
    const first = await getDeviceId()
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(await getDeviceId()).toBe(first)
  })

  it('gives the same id to calls that happen together', async () => {
    const ids = await Promise.all([getDeviceId(), getDeviceId(), getDeviceId()])
    expect(new Set(ids).size).toBe(1)
  })
})

describe('the name of the device', () => {
  it('starts as the name of the system', async () => {
    expect(await getDeviceName()).toBe(defaultDeviceName(navigator.userAgent))
  })

  it('keeps the name the user gives', async () => {
    expect(await setDeviceName('  Laptop   of Ana ')).toBe('Laptop of Ana')
    expect(await getDeviceName()).toBe('Laptop of Ana')
  })

  it('goes back to the name of the system when it is emptied', async () => {
    await setDeviceName('Laptop')
    expect(await setDeviceName('   ')).toBe(defaultDeviceName(navigator.userAgent))
    expect(await getDeviceName()).toBe(defaultDeviceName(navigator.userAgent))
  })

  it('does not touch the id', async () => {
    const id = await getDeviceId()
    await setDeviceName('Laptop')
    expect(await getDeviceId()).toBe(id)
  })
})
