import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { moveFolder } from './folder'
import { addFolder, addSubfolder, deleteFolder, moveFolderToParent } from './operations'
import { getFolder, listFolders } from './storage'
import type { Folder } from './types'

async function addChild(parentId: string, name: string): Promise<Folder> {
  const folder = await addSubfolder(parentId, { name })
  if (!folder) throw new Error('The parent folder does not exist')
  return folder
}

beforeEach(async () => {
  await db.folders.clear()
})

describe('moveFolder', () => {
  const folder: Folder = {
    id: 'a',
    name: 'Work',
    parentId: null,
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
  }

  it('sets the parent and refreshes updatedAt', () => {
    expect(moveFolder(folder, 'p', 2000)).toEqual({
      ...folder,
      parentId: 'p',
      updatedAt: 2000,
    })
  })

  it('does not modify the original folder', () => {
    moveFolder(folder, 'p', 2000)
    expect(folder.parentId).toBeNull()
    expect(folder.updatedAt).toBe(1000)
  })
})

describe('addSubfolder', () => {
  it('creates a folder inside the given parent', async () => {
    const parent = await addFolder({ name: 'Work' })
    const child = await addChild(parent.id, 'Projects')
    expect(child).toMatchObject({
      name: 'Projects',
      parentId: parent.id,
      deletedAt: null,
    })
    expect(await getFolder(child.id)).toEqual(child)
  })

  it('creates nothing when the parent does not exist', async () => {
    expect(await addSubfolder('missing', { name: 'Projects' })).toBeUndefined()
    expect(await listFolders()).toEqual([])
  })

  it('does not create a folder inside a deleted folder', async () => {
    const parent = await addFolder({ name: 'Work' })
    await deleteFolder(parent.id, 2000)
    expect(await addSubfolder(parent.id, { name: 'Projects' })).toBeUndefined()
    expect(await listFolders()).toEqual([])
  })
})

describe('moveFolderToParent', () => {
  it('moves a folder inside another folder and refreshes updatedAt', async () => {
    const work = await addFolder({ name: 'Work' })
    const ideas = await addFolder({ name: 'Ideas' })
    const moved = await moveFolderToParent(ideas.id, work.id, 2000)
    expect(moved).toMatchObject({ parentId: work.id, updatedAt: 2000 })
    expect(await getFolder(ideas.id)).toEqual(moved)
  })

  it('moves a nested folder back to the top level', async () => {
    const work = await addFolder({ name: 'Work' })
    const child = await addChild(work.id, 'Projects')
    const moved = await moveFolderToParent(child.id, null, 2000)
    expect(moved?.parentId).toBeNull()
  })

  it('keeps the folder as it is when it is already in that parent', async () => {
    const work = await addFolder({ name: 'Work' })
    const child = await addChild(work.id, 'Projects')
    expect(await moveFolderToParent(child.id, work.id, 2000)).toEqual(child)
    expect((await getFolder(child.id))?.updatedAt).toBe(child.updatedAt)
  })

  it('does not move a folder into itself', async () => {
    const work = await addFolder({ name: 'Work' })
    expect(await moveFolderToParent(work.id, work.id, 2000)).toBeUndefined()
    expect(await getFolder(work.id)).toEqual(work)
  })

  it('does not move a folder into its own subfolder', async () => {
    const work = await addFolder({ name: 'Work' })
    const child = await addChild(work.id, 'Projects')
    expect(await moveFolderToParent(work.id, child.id, 2000)).toBeUndefined()
    expect(await getFolder(work.id)).toEqual(work)
  })

  it('does not move a folder into a deeper descendant', async () => {
    const work = await addFolder({ name: 'Work' })
    const child = await addChild(work.id, 'Projects')
    const grandchild = await addChild(child.id, 'Ideas')
    expect(await moveFolderToParent(work.id, grandchild.id, 2000)).toBeUndefined()
    expect(await getFolder(work.id)).toEqual(work)
  })

  it('keeps the subfolders with the folder that moves', async () => {
    const work = await addFolder({ name: 'Work' })
    const child = await addChild(work.id, 'Projects')
    const archive = await addFolder({ name: 'Archive' })
    await moveFolderToParent(work.id, archive.id, 2000)
    expect((await getFolder(work.id))?.parentId).toBe(archive.id)
    expect(await getFolder(child.id)).toEqual(child)
  })

  it('returns undefined when the folder does not exist or is deleted', async () => {
    const target = await addFolder({ name: 'Target' })
    expect(await moveFolderToParent('missing', target.id, 2000)).toBeUndefined()
    const work = await addFolder({ name: 'Work' })
    await deleteFolder(work.id, 1500)
    expect(await moveFolderToParent(work.id, target.id, 2000)).toBeUndefined()
  })

  it('returns undefined when the new parent does not exist or is deleted', async () => {
    const work = await addFolder({ name: 'Work' })
    expect(await moveFolderToParent(work.id, 'missing', 2000)).toBeUndefined()
    const target = await addFolder({ name: 'Target' })
    await deleteFolder(target.id, 1500)
    expect(await moveFolderToParent(work.id, target.id, 2000)).toBeUndefined()
    expect((await getFolder(work.id))?.parentId).toBeNull()
  })
})
