import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createFolder, markFolderDeleted } from './folder'
import { addFolder, deleteFolder, updateFolderName } from './operations'
import { getFolder, listFolders, saveFolder } from './storage'

beforeEach(async () => {
  await db.folders.clear()
})

describe('addFolder', () => {
  it('saves a new empty top-level folder by default', async () => {
    const folder = await addFolder()
    expect(folder.name).toBe('')
    expect(folder.parentId).toBeNull()
    expect(await getFolder(folder.id)).toEqual(folder)
  })

  it('saves the given name and parent folder', async () => {
    const folder = await addFolder({ name: 'Math', parentId: 'parent-1' })
    expect(await getFolder(folder.id)).toMatchObject({
      name: 'Math',
      parentId: 'parent-1',
    })
  })
})

describe('updateFolderName', () => {
  it('saves the new name and refreshes updatedAt', async () => {
    await saveFolder(createFolder({ name: 'Old' }, 1000, 'a'))
    const updated = await updateFolderName('a', 'New', 2000)
    expect(updated).toMatchObject({ name: 'New', updatedAt: 2000 })
    expect(await getFolder('a')).toEqual(updated)
  })

  it('returns undefined for a folder that does not exist', async () => {
    expect(await updateFolderName('missing', 'New')).toBeUndefined()
  })

  it('does not rename a deleted folder', async () => {
    const folder = createFolder({ name: 'Old' }, 1000, 'a')
    await saveFolder(markFolderDeleted(folder, 2000))
    expect(await updateFolderName('a', 'New', 3000)).toBeUndefined()
    expect((await getFolder('a'))?.name).toBe('Old')
  })
})

describe('deleteFolder', () => {
  it('marks the folder as deleted and keeps it stored', async () => {
    await saveFolder(createFolder({ name: 'Math' }, 1000, 'a'))
    const deleted = await deleteFolder('a', 3000)
    expect(deleted?.deletedAt).toBe(3000)
    expect(await getFolder('a')).toEqual(deleted)
  })

  it('removes the folder from the list', async () => {
    await saveFolder(createFolder({ name: 'Math' }, 1000, 'a'))
    await saveFolder(createFolder({ name: 'Art' }, 1000, 'b'))
    await deleteFolder('a', 3000)
    const folders = await listFolders()
    expect(folders.map((folder) => folder.id)).toEqual(['b'])
  })

  it('returns undefined for a folder that does not exist', async () => {
    expect(await deleteFolder('missing')).toBeUndefined()
  })
})
