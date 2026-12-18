import { describe, expect, it } from 'vitest'
import { createNote } from '../notes/note'
import {
  cleanTagName,
  countNotesPerTag,
  createTag,
  markTagDeleted,
  MAX_TAG_NAME_LENGTH,
  recolorTag,
  renameTag,
  sameTagName,
  withoutTag,
  withTag,
  withTagReplaced,
} from './tag'

describe('cleanTagName', () => {
  it('takes the spaces around and the repeated ones', () => {
    expect(cleanTagName('  big   trip  ')).toBe('big trip')
  })

  it('takes the # a tag is written with', () => {
    expect(cleanTagName('#trip')).toBe('trip')
    expect(cleanTagName('##  trip')).toBe('trip')
    expect(cleanTagName('  # trip')).toBe('trip')
  })

  it('keeps a # that is not at the start', () => {
    expect(cleanTagName('c#')).toBe('c#')
  })

  it('is empty for nothing, spaces or only #', () => {
    expect(cleanTagName('')).toBe('')
    expect(cleanTagName('   ')).toBe('')
    expect(cleanTagName('#')).toBe('')
    expect(cleanTagName('# #')).toBe('#')
  })

  it('cuts a name that is too long, by letters and not in the middle of one', () => {
    const long = 'a'.repeat(MAX_TAG_NAME_LENGTH + 10)
    expect(cleanTagName(long)).toHaveLength(MAX_TAG_NAME_LENGTH)
    const emoji = '😀'.repeat(MAX_TAG_NAME_LENGTH + 5)
    expect(Array.from(cleanTagName(emoji))).toHaveLength(MAX_TAG_NAME_LENGTH)
  })

  it('does not leave a space at the end after cutting', () => {
    const text = `${'a'.repeat(MAX_TAG_NAME_LENGTH - 1)} b`
    expect(cleanTagName(text).endsWith(' ')).toBe(false)
  })
})

describe('sameTagName', () => {
  it('does not care about capital letters, accents, # or spaces', () => {
    expect(sameTagName('Café', 'cafe')).toBe(true)
    expect(sameTagName('#Trip', '  trip ')).toBe(true)
    expect(sameTagName('big  trip', 'Big Trip')).toBe(true)
  })

  it('tells different names apart', () => {
    expect(sameTagName('trip', 'trips')).toBe(false)
  })

  it('is never true for an empty name', () => {
    expect(sameTagName('', '')).toBe(false)
    expect(sameTagName('#', ' ')).toBe(false)
  })
})

describe('tags', () => {
  it('creates a tag with matching times and no color unless one is given', () => {
    expect(createTag({ name: 'trip' }, 1000, 't1')).toEqual({
      id: 't1',
      name: 'trip',
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
    expect(createTag({ name: 'trip', color: '#c580bb' }, 1000, 't1').color).toBe('#c580bb')
  })

  it('renames, recolors and deletes, changing the time of change and nothing else', () => {
    const tag = createTag({ name: 'trip' }, 1000, 't1')
    expect(renameTag(tag, 'travel', 2000)).toMatchObject({ name: 'travel', updatedAt: 2000 })
    expect(recolorTag(tag, '#c580bb', 2000)).toMatchObject({ color: '#c580bb', updatedAt: 2000 })
    expect(markTagDeleted(tag, 3000)).toMatchObject({
      deletedAt: 3000,
      updatedAt: 3000,
      name: 'trip',
    })
    expect(tag.name).toBe('trip')
  })
})

describe('the tags of a note', () => {
  const note = createNote({ title: 'A' }, 1000, 'n1')

  it('puts a tag on a note, at the end', () => {
    const one = withTag(note, 't1', 2000)
    const two = withTag(one, 't2', 3000)
    expect(two.tagIds).toEqual(['t1', 't2'])
    expect(two.updatedAt).toBe(3000)
    expect(note.tagIds).toEqual([])
  })

  it('does nothing when the note already has the tag, not even the time of change', () => {
    const one = withTag(note, 't1', 2000)
    expect(withTag(one, 't1', 3000)).toBe(one)
  })

  it('takes a tag off, keeping the order of the others', () => {
    const three = withTag(withTag(withTag(note, 't1'), 't2'), 't3')
    expect(withoutTag(three, 't2', 5000)).toMatchObject({ tagIds: ['t1', 't3'], updatedAt: 5000 })
  })

  it('does nothing when the note does not have the tag', () => {
    expect(withoutTag(note, 'missing', 5000)).toBe(note)
  })
})

describe('countNotesPerTag', () => {
  const noteWith = (id: string, tagIds: string[]) => ({ ...createNote({}, 1, id), tagIds })

  it('counts the notes that have each tag', () => {
    const counts = countNotesPerTag([
      noteWith('a', ['t1', 't2']),
      noteWith('b', ['t1']),
      noteWith('c', []),
    ])
    expect(counts.get('t1')).toBe(2)
    expect(counts.get('t2')).toBe(1)
    expect(counts.has('t3')).toBe(false)
  })

  it('counts a note once even when the tag is repeated in it', () => {
    expect(countNotesPerTag([noteWith('a', ['t1', 't1'])]).get('t1')).toBe(1)
  })

  it('is empty for no notes', () => {
    expect(countNotesPerTag([]).size).toBe(0)
  })
})

describe('withTagReplaced', () => {
  const note = { ...createNote({ title: 'A' }, 1000, 'n1'), tagIds: ['t1', 't2', 't3'] }

  it('changes the tag for the other one, in the same place', () => {
    expect(withTagReplaced(note, 't2', 't9', 5000)).toMatchObject({
      tagIds: ['t1', 't9', 't3'],
      updatedAt: 5000,
    })
    expect(note.tagIds).toEqual(['t1', 't2', 't3'])
  })

  it('does not put the new tag twice when the note already has it', () => {
    expect(withTagReplaced(note, 't3', 't1', 5000).tagIds).toEqual(['t1', 't2'])
    expect(withTagReplaced(note, 't1', 't3', 5000).tagIds).toEqual(['t3', 't2'])
  })

  it('does nothing when the note does not have the old tag', () => {
    expect(withTagReplaced(note, 'missing', 't9', 5000)).toBe(note)
  })
})
