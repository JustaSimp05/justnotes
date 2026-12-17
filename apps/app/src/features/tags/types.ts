export type Tag = {
  id: string
  name: string
  // The color the user chose, as "#rrggbb". Without it the tag gets one by itself, from its id.
  color?: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type TagInput = Partial<Pick<Tag, 'name' | 'color'>>
