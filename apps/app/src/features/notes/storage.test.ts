import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { createNote, markNoteDeleted } from './note'
import { getNote, listDeletedNotes, listNotes, saveNote } from './storage'

beforeEach(async () => {
  await db.notes.clear()
})

describe('saveNote and getNote', () => {
  it('saves a note and reads it back', async () => {
    const note = createNote({ title: 'Ideas' }, 1000, 'a')
    await saveNote(note)
    expect(await getNote('a')).toEqual(note)
  })

  it('returns undefined for an unknown id', async () => {
    expect(await getNote('missing')).toBeUndefined()
  })

  it('replaces the stored note when saving the same id again', async () => {
    const note = createNote({ title: 'Old' }, 1000, 'a')
    await saveNote(note)
    await saveNote({ ...note, title: 'New', updatedAt: 2000 })
    expect((await getNote('a'))?.title).toBe('New')
    expect(await db.notes.count()).toBe(1)
  })
})

describe('listNotes', () => {
  it('returns an empty list when there are no notes', async () => {
    expect(await listNotes()).toEqual([])
  })

  it('returns the most recently edited notes first', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(createNote({}, 3000, 'b'))
    await saveNote(createNote({}, 2000, 'c'))
    const notes = await listNotes()
    expect(notes.map((note) => note.id)).toEqual(['b', 'c', 'a'])
  })

  it('leaves out deleted notes', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'b'), 2000))
    const notes = await listNotes()
    expect(notes.map((note) => note.id)).toEqual(['a'])
  })
})

describe('listDeletedNotes', () => {
  it('is empty when nothing was deleted', async () => {
    await saveNote(createNote({}, 1000, 'a'))
    expect(await listDeletedNotes()).toEqual([])
  })

  it('returns only deleted notes, the ones deleted last first', async () => {
    await saveNote(createNote({}, 1000, 'live'))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'old'), 2000))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'recent'), 5000))
    await saveNote(markNoteDeleted(createNote({}, 1000, 'middle'), 3000))
    expect((await listDeletedNotes()).map((note) => note.id)).toEqual(['recent', 'middle', 'old'])
  })
})
