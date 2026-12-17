import { describe, expect, it } from 'vitest'
import { serializeContent } from '../editor/content'
import { formatNoteDate, notePreview, sortNotes } from './noteOrder'
import type { Note } from './types'

function note(id: string, title: string, createdAt: number, updatedAt: number): Note {
  return {
    id,
    title,
    content: '',
    folderId: null,
    tagIds: [],
    createdAt,
    updatedAt,
    deletedAt: null,
  }
}

const notes = [
  note('a', 'Banana', 10, 300),
  note('b', 'apple', 30, 100),
  note('c', '', 20, 400),
  note('d', 'Cherry 10', 40, 200),
  note('e', 'Cherry 9', 50, 50),
]

const ids = (list: Note[]) => list.map((item) => item.id)

describe('sortNotes', () => {
  it('puts the last edited first', () => {
    expect(ids(sortNotes(notes, 'edited', 'en'))).toEqual(['c', 'a', 'd', 'b', 'e'])
  })

  it('puts the newest created first', () => {
    expect(ids(sortNotes(notes, 'created', 'en'))).toEqual(['e', 'd', 'b', 'c', 'a'])
  })

  it('sorts by title without caring for case, with numbers in their order', () => {
    // "Cherry 9" is before "Cherry 10", and the note with no title goes last.
    expect(ids(sortNotes(notes, 'title', 'en'))).toEqual(['b', 'a', 'e', 'd', 'c'])
  })

  it('treats a title of spaces as no title', () => {
    const list = [note('x', '   ', 1, 1), note('y', 'Zed', 1, 1)]
    expect(ids(sortNotes(list, 'title', 'en'))).toEqual(['y', 'x'])
  })

  it('keeps the newest first when titles tie', () => {
    const list = [note('old', 'Same', 1, 10), note('new', 'same', 1, 20)]
    expect(ids(sortNotes(list, 'title', 'en'))).toEqual(['new', 'old'])
  })

  it('does not change the list it receives', () => {
    const before = ids(notes)
    sortNotes(notes, 'title', 'en')
    expect(ids(notes)).toEqual(before)
  })
})

describe('notePreview', () => {
  it('is the start of the text, on one line', () => {
    const content = serializeContent({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Buy milk' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'and   eggs' }] },
      ],
    })
    expect(notePreview(content)).toBe('Buy milk and eggs')
  })

  it('reads notes that were saved as plain text', () => {
    expect(notePreview('first\nsecond')).toBe('first second')
  })

  it('is empty for an empty note', () => {
    expect(notePreview('')).toBe('')
  })

  it('cuts a long text', () => {
    const preview = notePreview('word '.repeat(100))
    expect(preview.length).toBeLessThanOrEqual(121)
    expect(preview.endsWith('…')).toBe(true)
  })
})

describe('formatNoteDate', () => {
  const now = new Date(2026, 5, 15, 18, 0).getTime()

  it('shows the hour for today', () => {
    const text = formatNoteDate(new Date(2026, 5, 15, 9, 5).getTime(), now, 'en')
    expect(text).toMatch(/9:05/)
  })

  it('shows the day and the month for this year', () => {
    const text = formatNoteDate(new Date(2026, 2, 3, 9, 5).getTime(), now, 'en')
    expect(text).toBe('Mar 3')
  })

  it('shows the year for another year', () => {
    const text = formatNoteDate(new Date(2024, 2, 3, 9, 5).getTime(), now, 'en')
    expect(text).toBe('Mar 3, 2024')
  })
})
