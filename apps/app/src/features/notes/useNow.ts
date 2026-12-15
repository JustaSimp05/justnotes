import { useEffect, useState } from 'react'

// The current time in milliseconds, kept up to date every minute so a date in the list that
// said "14:32" says "Jun 15" once the day is over. Reading the clock inside a render would make
// the render depend on something that changes by itself, so it lives in state.
export function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}
