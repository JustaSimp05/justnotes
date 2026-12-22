// The subject of a note. It is kept apart from the note, like a pin, so putting a note in a
// subject never changes the note (its text, its time of edit, its sync).
export type NoteSubject = {
  // The note. A note is in one subject at most.
  noteId: string
  subjectId: string
  updatedAt: number
  // A link that was taken off stays as a deleted one, so the other devices can learn about it.
  deletedAt: number | null
}
