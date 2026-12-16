import { db } from '../notes/db'
import { createNoteImage, markImageDeleted, restoreImage } from './image'
import { getImage, listAllNoteImages, saveImage } from './storage'
import type { NoteImage, NoteImageInput } from './types'

export async function addImage(input: NoteImageInput): Promise<NoteImage> {
  const image = createNoteImage(input)
  await saveImage(image)
  return image
}

export async function deleteImage(
  id: string,
  now: number = Date.now(),
): Promise<NoteImage | undefined> {
  return db.transaction('rw', db.images, async () => {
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
  return db.transaction('rw', db.images, async () => {
    const image = await getImage(id)
    if (!image || image.deletedAt === null) return undefined
    const restored = restoreImage(image, now)
    await saveImage(restored)
    return restored
  })
}

// When a note goes to the trash its pictures go with it. Only the ones that were still alive
// are marked, and they are returned, so restoring the note can bring back exactly those.
export async function deleteNoteImages(
  noteId: string,
  now: number = Date.now(),
): Promise<NoteImage[]> {
  return db.transaction('rw', db.images, async () => {
    const images = (await listAllNoteImages(noteId)).filter((image) => image.deletedAt === null)
    const deleted = images.map((image) => markImageDeleted(image, now))
    for (const image of deleted) await saveImage(image)
    return deleted
  })
}
