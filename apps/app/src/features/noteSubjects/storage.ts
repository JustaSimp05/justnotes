import { db } from '../notes/db'
import type { NoteSubject } from './types'

export async function saveNoteSubject(link: NoteSubject): Promise<void> {
  await db.noteSubjects.put(link)
}

export async function getNoteSubject(noteId: string): Promise<NoteSubject | undefined> {
  return db.noteSubjects.get(noteId)
}

// The links that are on.
export async function listNoteSubjects(): Promise<NoteSubject[]> {
  return (await db.noteSubjects.toArray()).filter((link) => link.deletedAt === null)
}
