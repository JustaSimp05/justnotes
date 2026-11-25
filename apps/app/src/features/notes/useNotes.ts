import { useLiveQuery } from 'dexie-react-hooks'
import { listNotes } from './storage'
import type { Note } from './types'

// Returns the live list of notes, or undefined while it is still loading.
export function useNotes(): Note[] | undefined {
  return useLiveQuery(() => listNotes(), [])
}
