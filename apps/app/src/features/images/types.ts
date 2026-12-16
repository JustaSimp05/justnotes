// A picture inside a note. The file lives here and the note only keeps its id, so notes stay
// small. It is named NoteImage to not clash with the browser's own `Image`.
export type NoteImage = {
  id: string
  noteId: string
  blob: Blob
  mimeType: string
  // Size in pixels of the stored picture.
  width: number
  height: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type NoteImageInput = {
  noteId: string
  blob: Blob
  width: number
  height: number
}
