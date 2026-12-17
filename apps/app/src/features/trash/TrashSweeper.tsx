import { useEffect } from 'react'
import { purgeExpiredNotes } from '../notes/operations'

// How often the trash is looked at while the app stays open.
const EVERY = 60 * 60 * 1000

// Deletes for good the notes that have been in the trash for too long. It works with no internet:
// it only looks at this device, and the server is told on the next sync. It shows nothing.
export function TrashSweeper() {
  useEffect(() => {
    function sweep() {
      // If it fails, it is tried again at the next turn: no note is lost by waiting.
      purgeExpiredNotes().catch(() => {})
    }
    sweep()
    const timer = setInterval(sweep, EVERY)
    return () => clearInterval(timer)
  }, [])

  return null
}
