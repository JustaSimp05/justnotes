import type { NewNoteInput, Note, NoteInput } from './types'

export function createNote(
  input: NewNoteInput = {},
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): Note {
  return {
    id,
    title: input.title ?? '',
    content: input.content ?? '',
    folderId: input.folderId ?? null,
    tagIds: [],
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

export function moveNote(note: Note, folderId: string | null, now: number = Date.now()): Note {
  return { ...note, folderId, updatedAt: now }
}

export function markNoteDeleted(note: Note, now: number = Date.now()): Note {
  return { ...note, deletedAt: now, updatedAt: now }
}

// Brings a deleted note back, in the given folder (null is the top level).
export function markNoteRestored(
  note: Note,
  folderId: string | null,
  now: number = Date.now(),
): Note {
  return { ...note, folderId, deletedAt: null, updatedAt: now }
}
