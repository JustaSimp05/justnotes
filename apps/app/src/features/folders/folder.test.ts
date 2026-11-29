import { describe, expect, it } from 'vitest'
import { createFolder, markFolderDeleted, renameFolder } from './folder'

describe('createFolder', () => {
  it('creates an empty top-level folder with matching timestamps', () => {
    expect(createFolder({}, 1000, 'folder-1')).toEqual({
      id: 'folder-1',
      name: '',
      parentId: null,
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
  })

  it('uses the given name and parent folder', () => {
    const folder = createFolder({ name: 'Math', parentId: 'parent-1' }, 1000, 'a')
    expect(folder.name).toBe('Math')
    expect(folder.parentId).toBe('parent-1')
  })

  it('generates a different id for each folder by default', () => {
    expect(createFolder().id).not.toBe(createFolder().id)
  })
})

describe('renameFolder', () => {
  it('changes the name and refreshes updatedAt', () => {
    const folder = createFolder({ name: 'Old' }, 1000, 'a')
    expect(renameFolder(folder, 'New', 2000)).toEqual({
      ...folder,
      name: 'New',
      updatedAt: 2000,
    })
  })

  it('does not modify the original folder', () => {
    const folder = createFolder({ name: 'Old' }, 1000, 'a')
    renameFolder(folder, 'New', 2000)
    expect(folder.name).toBe('Old')
    expect(folder.updatedAt).toBe(1000)
  })
})

describe('markFolderDeleted', () => {
  it('sets deletedAt and refreshes updatedAt', () => {
    const folder = createFolder({}, 1000, 'a')
    const deleted = markFolderDeleted(folder, 3000)
    expect(deleted.deletedAt).toBe(3000)
    expect(deleted.updatedAt).toBe(3000)
  })
})
