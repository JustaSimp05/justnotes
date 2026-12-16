import type { NoteImage, NoteImageInput } from './types'

export function createNoteImage(
  input: NoteImageInput,
  now: number = Date.now(),
  id: string = crypto.randomUUID(),
): NoteImage {
  return {
    id,
    noteId: input.noteId,
    blob: input.blob,
    mimeType: input.blob.type,
    width: input.width,
    height: input.height,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
}

export function markImageDeleted(image: NoteImage, now: number = Date.now()): NoteImage {
  return { ...image, deletedAt: now, updatedAt: now }
}

export function restoreImage(image: NoteImage, now: number = Date.now()): NoteImage {
  return { ...image, deletedAt: null, updatedAt: now }
}
