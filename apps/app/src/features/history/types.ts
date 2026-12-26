// How a note was at some moment. It is never changed once made: the oldest ones are forgotten.
export type NoteVersion = {
  id: string
  noteId: string
  title: string
  content: string
  // When the note was last edited before it looked like this.
  savedAt: number
  // When the version was made.
  createdAt: number
}
