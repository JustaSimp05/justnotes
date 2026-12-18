import { useLiveQuery } from 'dexie-react-hooks'
import { getPin, listPins } from './storage'
import type { Pin } from './types'

// The pins that are on, the one nearest the top first. Undefined while they are being read.
export function usePins(): Pin[] | undefined {
  return useLiveQuery(() => listPins())
}

// Whether a note is pinned. Undefined while it is being read.
export function useIsPinned(noteId: string): boolean | undefined {
  return useLiveQuery(async () => {
    const pin = await getPin(noteId)
    return pin !== undefined && pin.deletedAt === null
  }, [noteId])
}
