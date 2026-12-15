// What happens when the PIN is wrong many times. The first failures cost nothing; from the fifth,
// each one makes the user wait: 10 seconds, then 30, then a minute, and a minute from then on
// until the PIN is right. A right PIN starts it all again. Nothing is ever deleted.

// Failures in a row that are free, counting the one that starts the waits.
export const FAILURES_BEFORE_WAIT = 5

// The waits in order. The last one is kept for every failure after it.
export const WAIT_STEPS_SECONDS = [10, 30, 60] as const

const LONGEST_WAIT_MS = WAIT_STEPS_SECONDS[WAIT_STEPS_SECONDS.length - 1] * 1000

export type Attempts = {
  // Wrong PINs in a row.
  failures: number
  // When the wait ends, in milliseconds. 0 is no wait.
  lockedUntil: number
}

export const NO_ATTEMPTS: Attempts = { failures: 0, lockedUntil: 0 }

// How long to wait after this many failures in a row, in milliseconds.
export function waitAfterFailures(failures: number): number {
  if (failures < FAILURES_BEFORE_WAIT) return 0
  const step = Math.min(failures - FAILURES_BEFORE_WAIT, WAIT_STEPS_SECONDS.length - 1)
  return WAIT_STEPS_SECONDS[step] * 1000
}

// The attempts after one more wrong PIN.
export function registerFailure(attempts: Attempts, now: number): Attempts {
  const failures = attempts.failures + 1
  const wait = waitAfterFailures(failures)
  return { failures, lockedUntil: wait > 0 ? now + wait : 0 }
}

// How long is left of the wait, in milliseconds. It is never more than the longest wait, so a
// clock that was moved back cannot lock the app for hours.
export function remainingWait(attempts: Attempts, now: number): number {
  return Math.min(Math.max(attempts.lockedUntil - now, 0), LONGEST_WAIT_MS)
}
