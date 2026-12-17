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
    const updated = await changeFolderColor('a', '#2563eb', 2000)
    expect(updated).toMatchObject({ color: '#2563eb', updatedAt: 2000 })
    expect(await getFolder('a')).toEqual(updated)
  })

  it('keeps the name and the parent folder', async () => {
    await saveFolder(createFolder({ name: 'Plans', parentId: 'work' }, 1000, 'a'))
    await changeFolderColor('a', '#db2777', 2000)
    expect(await getFolder('a')).toMatchObject({
      name: 'Plans',
      parentId: 'work',
      color: '#db2777',
    })
  })

  it('accepts any color, even a yellow, and saves it as #rrggbb', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'a'))
    expect((await changeFolderColor('a', '#FACC15', 2000))?.color).toBe('#facc15')
    expect((await changeFolderColor('a', 'C580BB', 3000))?.color).toBe('#c580bb')
    expect((await changeFolderColor('a', '#abc', 4000))?.color).toBe('#aabbcc')
  })

  it('ignores something that is not a color', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'a'))
    expect(await changeFolderColor('a', 'blue', 2000)).toBeUndefined()
    expect(await changeFolderColor('a', '#12', 2000)).toBeUndefined()
    expect((await getFolder('a'))?.color).toBeUndefined()
  })

  it('returns undefined for a folder that does not exist', async () => {
    expect(await changeFolderColor('missing', '#2563eb')).toBeUndefined()
  })

  it('does not recolor a deleted folder', async () => {
    const folder = createFolder({ name: 'Work' }, 1000, 'a')
    await saveFolder(markFolderDeleted(folder, 2000))
    expect(await changeFolderColor('a', '#2563eb', 3000)).toBeUndefined()
    expect((await getFolder('a'))?.color).toBeUndefined()
  })
})
