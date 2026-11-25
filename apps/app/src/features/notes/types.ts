export type Note = {
  id: string
  title: string
  content: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type NoteInput = Partial<Pick<Note, 'title' | 'content'>>
