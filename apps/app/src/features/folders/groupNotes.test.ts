import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createNote, markNoteDeleted } from '../notes/note'
import { getNote, saveNote } from '../notes/storage'
import { createFolder, markFolderDeleted } from './folder'
import { groupNotesIntoFolder, suggestFolderName } from './groupNotes'
import { getFolder, listFolders, saveFolder } from './storage'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('suggestFolderName', () => {
  it('uses the title of the note', () => {
    expect(suggestFolderName('  Ideas  ', 'Folder')).toBe('Ideas')
  })

  it('uses the fallback when the note has no title', () => {
    expect(suggestFolderName('   ', 'Folder')).toBe('Folder')
  })

  it('cuts a very long title', () => {
    expect(suggestFolderName('a'.repeat(100), 'Folder')).toHaveLength(40)
  })
})

describe('groupNotesIntoFolder', () => {
  it('creates a folder named after the target and puts both notes in it', async () => {
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan' }, 1000, 'b'))

    const result = await groupNotesIntoFolder('a', 'b', 'Folder', 2000)

    expect(result?.created).toBe(true)
    expect(result?.folder.name).toBe('Plan')
    expect(result?.folder.parentId).toBeNull()
    expect((await getNote('a'))?.folderId).toBe(result?.folder.id)
    expect((await getNote('b'))?.folderId).toBe(result?.folder.id)
    expect((await listFolders()).map((folder) => folder.id)).toEqual([result?.folder.id])
  })

  it('uses the fallback name when the target note has no title', async () => {
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await saveNote(createNote({}, 1000, 'b'))
    const result = await groupNotesIntoFolder('a', 'b', 'New folder', 2000)
    expect(result?.folder.name).toBe('New folder')
  })

  it('refreshes updatedAt on the notes it moves', async () => {
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan' }, 1000, 'b'))
    await groupNotesIntoFolder('a', 'b', 'Folder', 2000)
    expect((await getNote('a'))?.updatedAt).toBe(2000)
    expect((await getNote('b'))?.updatedAt).toBe(2000)
  })

  it('puts the note in the folder of the target when the target is already in one', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'work'))
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan', folderId: 'work' }, 1000, 'b'))

    const result = await groupNotesIntoFolder('a', 'b', 'Folder', 2000)

    expect(result?.created).toBe(false)
    expect(result?.folder.id).toBe('work')
    expect((await getNote('a'))?.folderId).toBe('work')
    expect(await listFolders()).toHaveLength(1)
  })

  it('leaves the notes alone when both are already in the same folder', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'work'))
    await saveNote(createNote({ title: 'Ideas', folderId: 'work' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan', folderId: 'work' }, 1000, 'b'))

    const result = await groupNotesIntoFolder('a', 'b', 'Folder', 2000)

    expect(result?.created).toBe(false)
    expect((await getNote('a'))?.updatedAt).toBe(1000)
  })

  it('takes a note out of its folder when it is dropped on a loose note', async () => {
    await saveFolder(createFolder({ name: 'Work' }, 1000, 'work'))
    await saveNote(createNote({ title: 'Ideas', folderId: 'work' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan' }, 1000, 'b'))

    const result = await groupNotesIntoFolder('a', 'b', 'Folder', 2000)

    expect(result?.created).toBe(true)
    expect(result?.folder.id).not.toBe('work')
    expect((await getNote('a'))?.folderId).toBe(result?.folder.id)
    expect(await getFolder('work')).toBeDefined()
  })

  it('does nothing when a note is dropped on itself', async () => {
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    expect(await groupNotesIntoFolder('a', 'a', 'Folder')).toBeUndefined()
    expect(await listFolders()).toEqual([])
  })

  it('does nothing when a note does not exist', async () => {
    await saveNote(createNote({ title: 'Plan' }, 1000, 'b'))
    expect(await groupNotesIntoFolder('missing', 'b', 'Folder')).toBeUndefined()
    expect(await groupNotesIntoFolder('b', 'missing', 'Folder')).toBeUndefined()
    expect(await listFolders()).toEqual([])
    expect((await getNote('b'))?.folderId).toBeNull()
  })

  it('does not group a deleted note', async () => {
    await saveNote(markNoteDeleted(createNote({ title: 'Ideas' }, 1000, 'a'), 1500))
    await saveNote(createNote({ title: 'Plan' }, 1000, 'b'))
    expect(await groupNotesIntoFolder('a', 'b', 'Folder')).toBeUndefined()
    expect(await listFolders()).toEqual([])
  })

  it('treats a deleted folder as no folder', async () => {
    await saveFolder(markFolderDeleted(createFolder({ name: 'Old' }, 1000, 'old'), 1500))
    await saveNote(createNote({ title: 'Ideas' }, 1000, 'a'))
    await saveNote(createNote({ title: 'Plan', folderId: 'old' }, 1000, 'b'))

    const result = await groupNotesIntoFolder('a', 'b', 'Folder', 2000)

    expect(result?.created).toBe(true)
    expect(result?.folder.id).not.toBe('old')
    expect((await getNote('b'))?.folderId).toBe(result?.folder.id)
  })
})
