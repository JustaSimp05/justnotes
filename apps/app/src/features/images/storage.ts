import { db } from '../notes/db'
import { recordChange } from '../sync/pending'
import type { NoteImage } from './types'

export async function saveImage(image: NoteImage): Promise<void> {
  await db.transaction('rw', db.images, db.pending, async () => {
    await db.images.put(image)
    await recordChange('image', image.id)
  })
}

// Also returns a deleted picture, so it can be brought back (undo, restore from the trash).
export async function getImage(id: string): Promise<NoteImage | undefined> {
  return db.images.get(id)
}

export async function listNoteImages(noteId: string): Promise<NoteImage[]> {
  const images = await db.images.where('noteId').equals(noteId).toArray()
  return images
    .filter((image) => image.deletedAt === null)
    .sort((a, b) => a.createdAt - b.createdAt)
}

// Every picture of a note, deleted ones included.
export async function listAllNoteImages(noteId: string): Promise<NoteImage[]> {
  return db.images.where('noteId').equals(noteId).toArray()
}

// The ids of the notes that have at least one picture that is not deleted.
export async function listNoteIdsWithImages(): Promise<Set<string>> {
  const ids = new Set<string>()
  await db.images.each((image) => {
    if (image.deletedAt === null) ids.add(image.noteId)
  })
  return ids
}
