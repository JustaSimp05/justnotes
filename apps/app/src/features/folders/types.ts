export type Folder = {
  id: string
  name: string
  parentId: string | null
  color?: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export type FolderInput = Partial<Pick<Folder, 'name' | 'parentId'>>
