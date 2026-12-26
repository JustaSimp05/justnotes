// A file of any kind kept with a note. It is listed under the note: the text of the note does not
// mention it, so adding or removing one never changes what was written.
export type Attachment = {
  id: string
  noteId: string
  name: string
  mimeType: string
  // Size of the file in bytes.
  size: number
  blob: Blob
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
