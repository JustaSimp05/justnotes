import { dropNoteAttachments } from '../attachments/operations'
import { deleteNoteImages, restoreNoteImages } from '../images/operations'
import { listAllNoteImages } from '../images/storage'
import { getFolder } from '../folders/storage'
import { expiresAt } from '../trash/retention'
import { dropNoteVersions, keepVersion } from '../history/operations'
import { db } from './db'
import { createNote, markNoteDeleted, markNoteRestored, moveNote, updateNote } from './note'
import { getNote, listDeletedNotes, saveNote } from './storage'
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
  // Read and written in one step: a change made in between (the sync brings one, for example)
  // would otherwise be written over with what was read before it.
  return db.transaction('rw', db.notes, db.noteVersions, db.pending, async () => {
    const note = await getNote(id)
    if (!note || note.deletedAt !== null) return undefined
    const updated = updateNote(note, changes, now)
    // The history keeps how the note was before its title or its text change.
    if (updated.title !== note.title || updated.content !== note.content) {
      await keepVersion(note, now)
    }
    await saveNote(updated)
    return updated
  })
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

// Deletes a note that is in the trash for good, with all its pictures, and forgets what was waiting
// to be sent about them. A note that is not in the trash is never touched. What the device knows of
// the revisions of the server is kept, so the same version coming back from the server is not
// taken as new.
// Returns false when there was nothing to delete.
export async function purgeNote(id: string, now: number = Date.now()): Promise<boolean> {
  return db.transaction(
    'rw',
    [
      db.notes,
      db.images,
      db.pins,
      db.noteSubjects,
      db.noteVersions,
      db.attachments,
      db.pending,
      db.conflicts,
      db.purges,
    ],
    async () => {
      const note = await getNote(id)
      if (!note || note.deletedAt === null) return false
      const images = await listAllNoteImages(id)
      // The server is told on the next sync.
      await db.purges.put({
        id,
        deletedAt: note.deletedAt,
        purgedAt: now,
        imageIds: images.map((image) => image.id),
      })
      for (const image of images) {
        await db.images.delete(image.id)
        await db.pending.delete(['image', image.id])
      }
      await db.notes.delete(id)
      await db.pending.delete(['note', id])
      await db.conflicts.delete(['note', id])
      // A pin has no use without its note.
      await db.pins.delete(id)
      await db.noteSubjects.delete(id)
      await dropNoteVersions(id)
      await dropNoteAttachments(id)
      await db.pending.delete(['pin', id])
      await db.pending.delete(['noteSubject', id])
      return true
    },
  )
}

// Deletes for good every note that is in the trash. Returns how many there were.
export async function emptyTrash(now: number = Date.now()): Promise<number> {
  const deleted = await listDeletedNotes()
  let count = 0
  for (const note of deleted) {
    if (await purgeNote(note.id, now)) count += 1
  }
  return count
}

// Deletes for good the notes that have been in the trash for too long (see TRASH_DAYS). Returns how
// many there were.
export async function purgeExpiredNotes(now: number = Date.now()): Promise<number> {
  let count = 0
  for (const note of await listDeletedNotes()) {
    if (
      note.deletedAt !== null &&
      expiresAt(note.deletedAt) <= now &&
      (await purgeNote(note.id, now))
    ) {
      count += 1
    }
  }
  return count
}
