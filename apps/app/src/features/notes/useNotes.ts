import { useLiveQuery } from 'dexie-react-hooks'
import { listDeletedNotes, listNotes } from './storage'
import type { Note } from './types'

// Returns the live list of notes, or undefined while it is still loading.
export function useNotes(): Note[] | undefined {
  return useLiveQuery(() => listNotes(), [])
}

// The live list of the notes in the trash, or undefined while it is still loading.
export function useDeletedNotes(): Note[] | undefined {
  return useLiveQuery(() => listDeletedNotes(), [])
}
