import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder, deleteFolder } from '../folders/operations'
import { db } from './db'
import { createNote } from './note'
import { addNote, moveNoteToFolder } from './operations'
import { getNote, listNotesInFolder, saveNote } from './storage'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
})

describe('addNote', () => {
  it('creates a note in the given folder', async () => {
    const folder = await addFolder({ name: 'Work' })
    const note = await addNote({ title: 'Plan', folderId: folder.id })
    expect(note.folderId).toBe(folder.id)
    expect((await getNote(note.id))?.folderId).toBe(folder.id)
  })

  it('creates a note outside any folder by default', async () => {
    const note = await addNote({ title: 'Loose' })
    expect(note.folderId).toBeNull()
  })
})

describe('moveNoteToFolder', () => {
  it('moves a note into a folder and refreshes updatedAt', async () => {
    const folder = await addFolder({ name: 'Work' })
    await saveNote(createNote({}, 1000, 'a'))
    const moved = await moveNoteToFolder('a', folder.id, 2000)
    expect(moved).toMatchObject({ folderId: folder.id, updatedAt: 2000 })
    expect(await getNote('a')).toEqual(moved)
  })

  it('moves a note back to the top level', async () => {
    const folder = await addFolder({ name: 'Work' })
    await saveNote(createNote({ folderId: folder.id }, 1000, 'a'))
    const moved = await moveNoteToFolder('a', null, 2000)
    expect(moved?.folderId).toBeNull()
  })

  it('keeps the note as it is when it is already in that folder', async () => {
    const folder = await addFolder({ name: 'Work' })
    const note = createNote({ folderId: folder.id }, 1000, 'a')
    await saveNote(note)
    expect(await moveNoteToFolder('a', folder.id, 2000)).toEqual(note)
    expect((await getNote('a'))?.updatedAt).toBe(1000)
  })

  it('returns undefined when the note does not exist', async () => {
    const folder = await addFolder({ name: 'Work' })
    expect(await moveNoteToFolder('missing', folder.id)).toBeUndefined()
  })

  it('does not move a deleted note', async () => {
    const folder = await addFolder({ name: 'Work' })
    await saveNote({ ...createNote({}, 1000, 'a'), deletedAt: 2000 })
    expect(await moveNoteToFolder('a', folder.id, 3000)).toBeUndefined()
    expect((await getNote('a'))?.folderId).toBeNull()
  })

  it('does not move a note into a folder that does not exist', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    expect(await moveNoteToFolder('a', 'missing', 2000)).toBeUndefined()
    expect((await getNote('a'))?.folderId).toBeNull()
  })

  it('does not move a note into a deleted folder', async () => {
    const folder = await addFolder({ name: 'Work' })
    await deleteFolder(folder.id, 2000)
    await saveNote(createNote({}, 1000, 'a'))
    expect(await moveNoteToFolder('a', folder.id, 3000)).toBeUndefined()
    expect((await getNote('a'))?.folderId).toBeNull()
  })
})

describe('listNotesInFolder', () => {
  it('returns only the notes of the given folder, newest first', async () => {
    await saveNote(createNote({ folderId: 'f1' }, 1000, 'a'))
    await saveNote(createNote({ folderId: 'f1' }, 3000, 'b'))
    await saveNote(createNote({ folderId: 'f2' }, 2000, 'c'))
    const notes = await listNotesInFolder('f1')
    expect(notes.map((note) => note.id)).toEqual(['b', 'a'])
  })

  it('returns the notes outside any folder when given null', async () => {
    await saveNote(createNote({ folderId: 'f1' }, 1000, 'a'))
    await saveNote(createNote({}, 2000, 'b'))
    const notes = await listNotesInFolder(null)
    expect(notes.map((note) => note.id)).toEqual(['b'])
  })

  it('leaves out deleted notes', async () => {
    await saveNote(createNote({ folderId: 'f1' }, 1000, 'a'))
    const deleted = { ...createNote({ folderId: 'f1' }, 2000, 'b'), deletedAt: 3000 }
    await saveNote(deleted)
    const notes = await listNotesInFolder('f1')
    expect(notes.map((note) => note.id)).toEqual(['a'])
  })
})
