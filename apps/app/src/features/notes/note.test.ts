import { describe, expect, it } from 'vitest'
import { createNote, markNoteDeleted, markNoteRestored, moveNote, updateNote } from './note'

describe('createNote', () => {
  it('creates an empty top-level note with matching timestamps', () => {
    expect(createNote({}, 1000, 'note-1')).toEqual({
      id: 'note-1',
      title: '',
      content: '',
      folderId: null,
      tagIds: [],
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
  })

  it('uses the given title and content', () => {
    const note = createNote({ title: 'Ideas', content: 'Buy milk' }, 1000, 'a')
    expect(note.title).toBe('Ideas')
    expect(note.content).toBe('Buy milk')
  })

  it('uses the given folder', () => {
    const note = createNote({ folderId: 'folder-1' }, 1000, 'a')
    expect(note.folderId).toBe('folder-1')
  })

  it('generates a different id for each note by default', () => {
    expect(createNote().id).not.toBe(createNote().id)
  })
})

describe('updateNote', () => {
  it('changes only the given fields and refreshes updatedAt', () => {
    const note = createNote({ title: 'Old', content: 'Text' }, 1000, 'a')
    const updated = updateNote(note, { title: 'New' }, 2000)
    expect(updated).toEqual({
      ...note,
      title: 'New',
      content: 'Text',
      updatedAt: 2000,
    })
  })

  it('does not modify the original note', () => {
    const note = createNote({ title: 'Old' }, 1000, 'a')
    updateNote(note, { title: 'New' }, 2000)
    expect(note.title).toBe('Old')
    expect(note.updatedAt).toBe(1000)
  })
})

describe('moveNote', () => {
  it('sets the folder and refreshes updatedAt', () => {
    const note = createNote({ title: 'Ideas' }, 1000, 'a')
    expect(moveNote(note, 'folder-1', 2000)).toEqual({
      ...note,
      folderId: 'folder-1',
      updatedAt: 2000,
    })
  })

  it('moves a note back to the top level with null', () => {
    const note = createNote({ folderId: 'folder-1' }, 1000, 'a')
    expect(moveNote(note, null, 2000).folderId).toBeNull()
  })

  it('does not modify the original note', () => {
    const note = createNote({}, 1000, 'a')
    moveNote(note, 'folder-1', 2000)
    expect(note.folderId).toBeNull()
    expect(note.updatedAt).toBe(1000)
  })
})

describe('markNoteDeleted', () => {
  it('sets deletedAt and refreshes updatedAt', () => {
    const note = createNote({}, 1000, 'a')
    const deleted = markNoteDeleted(note, 3000)
    expect(deleted.deletedAt).toBe(3000)
    expect(deleted.updatedAt).toBe(3000)
  })
})

describe('markNoteRestored', () => {
  it('clears deletedAt, sets the folder and refreshes updatedAt', () => {
    const note = markNoteDeleted(createNote({ folderId: 'f' }, 1000, 'a'), 2000)
    expect(markNoteRestored(note, 'g', 3000)).toMatchObject({
      folderId: 'g',
      deletedAt: null,
      updatedAt: 3000,
      createdAt: 1000,
    })
  })

  it('can put the note at the top level', () => {
    const note = markNoteDeleted(createNote({ folderId: 'f' }, 1000, 'a'), 2000)
    expect(markNoteRestored(note, null, 3000).folderId).toBeNull()
  })

  it('does not modify the original note', () => {
    const note = markNoteDeleted(createNote({}, 1000, 'a'), 2000)
    markNoteRestored(note, null, 3000)
    expect(note.deletedAt).toBe(2000)
  })
})
