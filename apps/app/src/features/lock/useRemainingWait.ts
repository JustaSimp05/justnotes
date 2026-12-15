import { useEffect, useState } from 'react'
import { remainingWait } from './lockout'
import type { Attempts } from './lockout'

// How long is left of a wait after too many failures, going down by itself. `refresh` re-reads
// the clock, for after a try. The time lives in state: reading the clock while drawing would make
// the drawing depend on something that changes by itself.
export function useRemainingWait(
  attempts: Attempts | undefined,
  clock: () => number,
): { wait: number; refresh: () => void } {
  const [now, setNow] = useState(() => clock())
  const wait = attempts === undefined ? 0 : remainingWait(attempts, now)
  const waiting = wait > 0

  useEffect(() => {
    if (!waiting) return
    const timer = window.setInterval(() => setNow(clock()), 250)
    return () => window.clearInterval(timer)
  }, [waiting, clock])

  return { wait, refresh: () => setNow(clock()) }
}
