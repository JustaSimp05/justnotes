import { useLiveQuery } from 'dexie-react-hooks'
import { listNoteSubjects } from './storage'
import type { NoteSubject } from './types'

// The links between notes and subjects that are on. Undefined while they are being read.
export function useNoteSubjects(): NoteSubject[] | undefined {
  return useLiveQuery(() => listNoteSubjects())
}
