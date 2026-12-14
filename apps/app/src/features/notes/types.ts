export type Note = {
  id: string
  title: string
  content: string
  folderId: string | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type NoteInput = Partial<Pick<Note, 'title' | 'content'>>

export type NewNoteInput = NoteInput & Partial<Pick<Note, 'folderId'>>
