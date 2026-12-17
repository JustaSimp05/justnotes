import { recordChange } from '../sync/pending'
import { db } from './db'
import type { Note } from './types'

export async function saveNote(note: Note): Promise<void> {
  await db.transaction('rw', db.notes, db.pending, async () => {
    await db.notes.put(note)
    await recordChange('note', note.id)
  })
}

export async function getNote(id: string): Promise<Note | undefined> {
  return db.notes.get(id)
}

export async function listNotes(): Promise<Note[]> {
  const notes = await db.notes.orderBy('updatedAt').reverse().toArray()
  return notes.filter((note) => note.deletedAt === null)
}

export async function listNotesInFolder(folderId: string | null): Promise<Note[]> {
  const notes = await listNotes()
  return notes.filter((note) => note.folderId === folderId)
}
