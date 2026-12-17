import { useEffect } from 'react'
import { useUpdate } from './updateContext'

const EVERY = 6 * 60 * 60 * 1000

// Looks for a newer version when the app opens, when the connection comes back, and every few
// hours. Without a connection it does nothing. Put it once, inside the app.
export function UpdateRunner({ enabled = import.meta.env.MODE !== 'test' }: { enabled?: boolean }) {
  const { store } = useUpdate()
  useEffect(() => {
    if (!enabled) return
    void store.refresh()
    const timer = window.setInterval(() => void store.refresh(), EVERY)
    const onOnline = () => void store.refresh()
    window.addEventListener('online', onOnline)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
    }
  }, [store, enabled])
  return null
}
