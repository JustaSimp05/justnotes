import { db } from '../notes/db'
import { browserDecoder } from './browserDecoder'
import { createNoteImage, markImageDeleted, restoreImage } from './image'
import { prepareImage } from './prepare'
import type { ImageDecoder } from './prepare'
import { getImage, listAllNoteImages, saveImage } from './storage'
import type { NoteImage, NoteImageInput } from './types'

export async function addImage(input: NoteImageInput): Promise<NoteImage> {
  const image = createNoteImage(input)
  await saveImage(image)
  return image
}

// Stores a file of the user as a picture of the note, scaled down if it is big. Throws an
// ImageError when the file is not a picture or cannot be read.
export async function addImageFromFile(
  noteId: string,
  file: Blob,
  decode: ImageDecoder = browserDecoder,
): Promise<NoteImage> {
  const prepared = await prepareImage(file, decode)
  return addImage({ noteId, ...prepared })
}

export async function deleteImage(
  id: string,
  now: number = Date.now(),
): Promise<NoteImage | undefined> {
  return db.transaction('rw', db.images, db.pending, async () => {
    const image = await getImage(id)
    if (!image || image.deletedAt !== null) return undefined
    const deleted = markImageDeleted(image, now)
    await saveImage(deleted)
    return deleted
  })
}

export async function undeleteImage(
  id: string,
  now: number = Date.now(),
): Promise<NoteImage | undefined> {
  return db.transaction('rw', db.images, db.pending, async () => {
    const image = await getImage(id)
    if (!image || image.deletedAt === null) return undefined
    const restored = restoreImage(image, now)
    await saveImage(restored)
    return restored
  })
}

// When a note goes to the trash its pictures go with it. Only the ones that were still alive
// are marked, and they are returned, so restoring the note can bring back exactly those.
// Brings back the pictures that went to the trash together with a note: the ones deleted at the
// very moment the note was. A picture that the user removed on its own before stays removed.
export async function restoreNoteImages(
  noteId: string,
  noteDeletedAt: number,
  now: number = Date.now(),
): Promise<NoteImage[]> {
  return db.transaction('rw', db.images, db.pending, async () => {
    const images = (await listAllNoteImages(noteId)).filter(
      (image) => image.deletedAt === noteDeletedAt,
    )
    const restored = images.map((image) => restoreImage(image, now))
    for (const image of restored) await saveImage(image)
    return restored
  })
}

export async function deleteNoteImages(
  noteId: string,
  now: number = Date.now(),
): Promise<NoteImage[]> {
  return db.transaction('rw', db.images, db.pending, async () => {
    const images = (await listAllNoteImages(noteId)).filter((image) => image.deletedAt === null)
    const deleted = images.map((image) => markImageDeleted(image, now))
    for (const image of deleted) await saveImage(image)
    return deleted
  })
}
