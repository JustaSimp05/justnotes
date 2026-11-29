import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createNote } from '../notes/note'
import { getNote, saveNote } from '../notes/storage'
import { addFolder, deleteFolder } from './operations'
import { getFolder, saveFolder } from './storage'

async function addFolderIn(name: string, parentId: string | null) {
  const folder = await addFolder({ name })
  const nested = { ...folder, parentId }
  await saveFolder(nested)
  return nested
}

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('deleteFolder with notes and subfolders', () => {
  it('moves the notes of a top-level folder to the top level', async () => {
    const folder = await addFolderIn('Work', null)
    await saveNote(createNote({ folderId: folder.id }, 1000, 'a'))
    await saveNote(createNote({ folderId: folder.id }, 1000, 'b'))
    await deleteFolder(folder.id, 2000)
    const expected = { folderId: null, updatedAt: 2000, deletedAt: null }
    expect(await getNote('a')).toMatchObject(expected)
    expect(await getNote('b')).toMatchObject(expected)
  })

  it('moves the notes of a nested folder to its parent folder', async () => {
    const parent = await addFolderIn('Work', null)
    const child = await addFolderIn('Projects', parent.id)
    await saveNote(createNote({ folderId: child.id }, 1000, 'a'))
    await deleteFolder(child.id, 2000)
    expect((await getNote('a'))?.folderId).toBe(parent.id)
  })

  it('moves the subfolders of a nested folder to its parent folder', async () => {
    const parent = await addFolderIn('Work', null)
    const child = await addFolderIn('Projects', parent.id)
    const grandchild = await addFolderIn('Ideas', child.id)
    await deleteFolder(child.id, 2000)
    expect(await getFolder(grandchild.id)).toMatchObject({
      parentId: parent.id,
      updatedAt: 2000,
      deletedAt: null,
    })
  })

  it('moves the subfolders of a top-level folder to the top level', async () => {
    const folder = await addFolderIn('Work', null)
    const child = await addFolderIn('Projects', folder.id)
    await deleteFolder(folder.id, 2000)
    expect((await getFolder(child.id))?.parentId).toBeNull()
  })

  it('leaves the notes and folders of other folders alone', async () => {
    const folder = await addFolderIn('Work', null)
    const other = await addFolderIn('Other', null)
    const kept = createNote({ folderId: other.id }, 1000, 'x')
    await saveNote(kept)
    await deleteFolder(folder.id, 2000)
    expect(await getNote('x')).toEqual(kept)
    expect(await getFolder(other.id)).toEqual(other)
  })

  it('does nothing when the folder does not exist or is already deleted', async () => {
    expect(await deleteFolder('missing', 2000)).toBeUndefined()
    const folder = await addFolderIn('Work', null)
    await deleteFolder(folder.id, 2000)
    await saveNote(createNote({ folderId: folder.id }, 1500, 'a'))
    expect(await deleteFolder(folder.id, 3000)).toBeUndefined()
    expect((await getNote('a'))?.updatedAt).toBe(1500)
  })

  it('keeps notes that were already deleted as they are', async () => {
    const folder = await addFolderIn('Work', null)
    const trashed = {
      ...createNote({ folderId: folder.id }, 1000, 'a'),
      deletedAt: 1500,
    }
    await saveNote(trashed)
    await deleteFolder(folder.id, 2000)
    expect(await getNote('a')).toEqual(trashed)
  })
})
