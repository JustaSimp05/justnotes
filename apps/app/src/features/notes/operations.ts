import { createNote, markNoteDeleted, updateNote } from './note'
import { getNote, saveNote } from './storage'
import type { Note, NoteInput } from './types'

export async function addNote(input: NoteInput = {}): Promise<Note> {
  const note = createNote(input)
  await saveNote(note)
  return note
}

export async function editNote(
  id: string,
  changes: NoteInput,
  now: number = Date.now(),
): Promise<Note | undefined> {
  const note = await getNote(id)
  if (!note || note.deletedAt !== null) return undefined
  const updated = updateNote(note, changes, now)
  await saveNote(updated)
  return updated
}

export async function deleteNote(id: string, now: number = Date.now()): Promise<Note | undefined> {
  const note = await getNote(id)
  if (!note || note.deletedAt !== null) return undefined
  const deleted = markNoteDeleted(note, now)
  await saveNote(deleted)
  return deleted
}
