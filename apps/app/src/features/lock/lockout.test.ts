import { describe, expect, it } from 'vitest'
import {
  FAILURES_BEFORE_WAIT,
  NO_ATTEMPTS,
  registerFailure,
  remainingWait,
  waitAfterFailures,
} from './lockout'
import type { Attempts } from './lockout'

const NOW = 1_000_000

// The attempts after this many wrong PINs in a row, one at the same instant after another.
function afterFailures(count: number): Attempts {
  let attempts = NO_ATTEMPTS
  for (let index = 0; index < count; index += 1) attempts = registerFailure(attempts, NOW)
  return attempts
}

describe('waitAfterFailures', () => {
  it('is free for the first failures', () => {
    for (let failures = 0; failures < FAILURES_BEFORE_WAIT; failures += 1) {
      expect(waitAfterFailures(failures)).toBe(0)
    }
  })

  it('waits 10 seconds, then 30, then a minute', () => {
    expect(waitAfterFailures(5)).toBe(10_000)
    expect(waitAfterFailures(6)).toBe(30_000)
    expect(waitAfterFailures(7)).toBe(60_000)
  })

  it('stays at a minute for every failure after that', () => {
    expect(waitAfterFailures(8)).toBe(60_000)
    expect(waitAfterFailures(50)).toBe(60_000)
  })
})

describe('registerFailure', () => {
  it('counts the failure without a wait at first', () => {
    expect(afterFailures(1)).toEqual({ failures: 1, lockedUntil: 0 })
    expect(afterFailures(4)).toEqual({ failures: 4, lockedUntil: 0 })
  })

  it('sets the end of the wait from the moment of the failure', () => {
    expect(afterFailures(5)).toEqual({ failures: 5, lockedUntil: NOW + 10_000 })
    expect(afterFailures(6)).toEqual({ failures: 6, lockedUntil: NOW + 30_000 })
    expect(afterFailures(7)).toEqual({ failures: 7, lockedUntil: NOW + 60_000 })
    expect(afterFailures(9)).toEqual({ failures: 9, lockedUntil: NOW + 60_000 })
  })

  it('does not change the attempts it receives', () => {
    const before = { failures: 2, lockedUntil: 0 }
    registerFailure(before, NOW)
    expect(before).toEqual({ failures: 2, lockedUntil: 0 })
  })
})

describe('remainingWait', () => {
  it('is nothing when there is no wait', () => {
    expect(remainingWait(NO_ATTEMPTS, NOW)).toBe(0)
  })

  it('goes down with the time and ends', () => {
    const attempts = afterFailures(5)
    expect(remainingWait(attempts, NOW)).toBe(10_000)
    expect(remainingWait(attempts, NOW + 4_000)).toBe(6_000)
    expect(remainingWait(attempts, NOW + 10_000)).toBe(0)
    expect(remainingWait(attempts, NOW + 99_000)).toBe(0)
  })

  it('is never more than a minute, so a clock moved back cannot lock the app for hours', () => {
    const attempts = { failures: 7, lockedUntil: NOW + 3 * 60 * 60 * 1000 }
    expect(remainingWait(attempts, NOW)).toBe(60_000)
  })
})
