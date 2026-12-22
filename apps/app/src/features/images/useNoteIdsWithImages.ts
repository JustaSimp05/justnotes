import { useLiveQuery } from 'dexie-react-hooks'
import { listNoteIdsWithImages } from './storage'

// The ids of the notes that have at least one picture. Undefined while it is being read.
export function useNoteIdsWithImages(): ReadonlySet<string> | undefined {
  return useLiveQuery(() => listNoteIdsWithImages())
}
