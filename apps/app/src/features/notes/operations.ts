import { deleteNoteImages, restoreNoteImages } from '../images/operations'
import { getFolder } from '../folders/storage'
import { db } from './db'
import { createNote, markNoteDeleted, markNoteRestored, moveNote, updateNote } from './note'
import { getNote, saveNote } from './storage'
import type { NewNoteInput, Note, NoteInput } from './types'

export async function addNote(input: NewNoteInput = {}): Promise<Note> {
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

export async function moveNoteToFolder(
  id: string,
  folderId: string | null,
  now: number = Date.now(),
): Promise<Note | undefined> {
  const note = await getNote(id)
  if (!note || note.deletedAt !== null) return undefined
  if (note.folderId === folderId) return note
  if (folderId !== null) {
    const folder = await getFolder(folderId)
    if (!folder || folder.deletedAt !== null) return undefined
  }
  const moved = moveNote(note, folderId, now)
  await saveNote(moved)
  return moved
}

export async function deleteNote(id: string, now: number = Date.now()): Promise<Note | undefined> {
  // The pictures of the note go to the trash with it.
  return db.transaction('rw', db.notes, db.images, db.pending, async () => {
    const note = await getNote(id)
    if (!note || note.deletedAt !== null) return undefined
    const deleted = markNoteDeleted(note, now)
    await saveNote(deleted)
    await deleteNoteImages(id, now)
    return deleted
  })
}

// Takes a note out of the trash, with the pictures that went with it. It goes back to its folder,
// or to the top level when that folder was deleted in the meantime.
export async function restoreNote(id: string, now: number = Date.now()): Promise<Note | undefined> {
  return db.transaction('rw', db.notes, db.folders, db.images, db.pending, async () => {
    const note = await getNote(id)
    if (!note || note.deletedAt === null) return undefined
    let folderId = note.folderId
    if (folderId !== null) {
      const folder = await getFolder(folderId)
      if (!folder || folder.deletedAt !== null) folderId = null
    }
    await restoreNoteImages(id, note.deletedAt, now)
    const restored = markNoteRestored(note, folderId, now)
    await saveNote(restored)
    return restored
  })
}
