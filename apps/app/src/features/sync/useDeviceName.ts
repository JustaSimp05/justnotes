import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../notes/db'
import { defaultDeviceName } from './device'

// The name of this device, kept up to date. It is undefined for a moment while it is read.
export function useDeviceName(): string | undefined {
  return useLiveQuery(async () => {
    const saved = await db.syncState.get('deviceName')
    return saved ? saved.value : defaultDeviceName(navigator.userAgent)
  }, [])
}
