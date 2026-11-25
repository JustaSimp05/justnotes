import type { Note, NoteInput } from './types'

export function createNote(
  input: NoteInput = {},
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): Note {
  return {
    id,
    title: input.title ?? '',
    content: input.content ?? '',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
}

export function updateNote(note: Note, changes: NoteInput, now: number = Date.now()): Note {
  return {
    ...note,
    title: changes.title ?? note.title,
    content: changes.content ?? note.content,
    updatedAt: now,
  }
}

export function markNoteDeleted(note: Note, now: number = Date.now()): Note {
  return { ...note, deletedAt: now, updatedAt: now }
}
