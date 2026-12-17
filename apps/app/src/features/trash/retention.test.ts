import { describe, expect, it } from 'vitest'
import { daysLeft, expiresAt, TRASH_DAYS } from './retention'

const DAY = 24 * 60 * 60 * 1000

describe('retention of the trash', () => {
  it('keeps a deleted note for 30 days', () => {
    expect(TRASH_DAYS).toBe(30)
    expect(expiresAt(1000)).toBe(1000 + 30 * DAY)
  })

  it('counts the whole days left, rounding up', () => {
    expect(daysLeft(0, 0)).toBe(30)
    expect(daysLeft(0, 1)).toBe(30)
    expect(daysLeft(0, 10 * DAY)).toBe(20)
    expect(daysLeft(0, 29 * DAY + 1)).toBe(1)
  })

  it('is 0 on the day it goes, and never below', () => {
    expect(daysLeft(0, 30 * DAY)).toBe(0)
    expect(daysLeft(0, 45 * DAY)).toBe(0)
  })
})
