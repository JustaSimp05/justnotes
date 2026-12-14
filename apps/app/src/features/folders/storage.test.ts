import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createFolder, markFolderDeleted } from './folder'
import { getFolder, listFolders, saveFolder } from './storage'

beforeEach(async () => {
  await db.folders.clear()
})

describe('saveFolder and getFolder', () => {
  it('saves a folder and reads it back', async () => {
    const folder = createFolder({ name: 'Math' }, 1000, 'a')
    await saveFolder(folder)
    expect(await getFolder('a')).toEqual(folder)
  })

  it('returns undefined for an unknown id', async () => {
    expect(await getFolder('missing')).toBeUndefined()
  })

  it('replaces the stored folder when saving the same id again', async () => {
    const folder = createFolder({ name: 'Old' }, 1000, 'a')
    await saveFolder(folder)
    await saveFolder({ ...folder, name: 'New', updatedAt: 2000 })
    expect((await getFolder('a'))?.name).toBe('New')
    expect(await db.folders.count()).toBe(1)
  })
})

describe('listFolders', () => {
  it('returns an empty list when there are no folders', async () => {
    expect(await listFolders()).toEqual([])
  })

  it('returns the folders sorted by name, ignoring case', async () => {
    await saveFolder(createFolder({ name: 'cherry' }, 1000, 'c'))
    await saveFolder(createFolder({ name: 'apple' }, 1000, 'a'))
    await saveFolder(createFolder({ name: 'Banana' }, 1000, 'b'))
    const folders = await listFolders()
    expect(folders.map((folder) => folder.id)).toEqual(['a', 'b', 'c'])
  })

  it('leaves out deleted folders', async () => {
    await saveFolder(createFolder({ name: 'Keep' }, 1000, 'a'))
    await saveFolder(markFolderDeleted(createFolder({ name: 'Gone' }, 1000, 'b'), 2000))
    const folders = await listFolders()
    expect(folders.map((folder) => folder.id)).toEqual(['a'])
  })
})
