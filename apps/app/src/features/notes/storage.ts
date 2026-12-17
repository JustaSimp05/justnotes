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

// The notes in the trash, the ones deleted last first.
export async function listDeletedNotes(): Promise<Note[]> {
  const notes = await db.notes.filter((note) => note.deletedAt !== null).toArray()
  return notes.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
}

export async function listNotesInFolder(folderId: string | null): Promise<Note[]> {
  const notes = await listNotes()
  return notes.filter((note) => note.folderId === folderId)
}
