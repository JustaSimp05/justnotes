import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createFolder, markFolderDeleted } from './folder'
import { changeFolderColor } from './folderColorActions'
import { getFolder, saveFolder } from './storage'

beforeEach(async () => {
  await db.folders.clear()
})

describe('changeFolderColor', () => {
  it('saves the color and refreshes updatedAt', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'a'))
    const updated = await changeFolderColor('a', 'blue', 2000)
    expect(updated).toMatchObject({ color: 'blue', updatedAt: 2000 })
    expect(await getFolder('a')).toEqual(updated)
  })

  it('keeps the name and the parent folder', async () => {
    await saveFolder(createFolder({ name: 'Plans', parentId: 'work' }, 1000, 'a'))
    await changeFolderColor('a', 'pink', 2000)
    expect(await getFolder('a')).toMatchObject({
      name: 'Plans',
      parentId: 'work',
      color: 'pink',
    })
  })

  it('ignores a color that is not in the palette', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'a'))
    expect(await changeFolderColor('a', 'yellow', 2000)).toBeUndefined()
    expect((await getFolder('a'))?.color).toBeUndefined()
  })

  it('returns undefined for a folder that does not exist', async () => {
    expect(await changeFolderColor('missing', 'blue')).toBeUndefined()
  })

  it('does not recolor a deleted folder', async () => {
    const folder = createFolder({ name: 'Work' }, 1000, 'a')
    await saveFolder(markFolderDeleted(folder, 2000))
    expect(await changeFolderColor('a', 'blue', 3000)).toBeUndefined()
    expect((await getFolder('a'))?.color).toBeUndefined()
  })
})
