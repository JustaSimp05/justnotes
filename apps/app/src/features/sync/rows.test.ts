import { describe, expect, it } from 'vitest'
import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import { parseFolderRow, parseNoteRow, parseTagRow, toFolderRow, toNoteRow, toTagRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }

const note: Note = {
  id: 'n1',
  title: 'Title',
  content: '{"type":"doc"}',
  folderId: 'f1',
  tagIds: [],
  createdAt: 1000,
  updatedAt: 2000,
  deletedAt: null,
}

const folder: Folder = {
  id: 'f1',
  name: 'Work',
  parentId: null,
  color: 'blue',
  createdAt: 1000,
  updatedAt: 2000,
  deletedAt: null,
}

const server = { revision: 3, change_seq: 42, user_id: 'u1' }

describe('toNoteRow', () => {
  it('uses the names of the table and says which device wrote it', () => {
    expect(toNoteRow(note, device)).toEqual({
      id: 'n1',
      title: 'Title',
      content: '{"type":"doc"}',
      folder_id: 'f1',
      tag_ids: [],
      created_at: 1000,
      updated_at: 2000,
      deleted_at: null,
      device_id: 'device-1',
      device_name: 'Windows',
    })
  })

  it('sends the ids of the tags of the note', () => {
    expect(toNoteRow({ ...note, tagIds: ['t1', 't2'] }, device).tag_ids).toEqual(['t1', 't2'])
  })

  it('does not send what the server decides', () => {
    const row = toNoteRow(note, device)
    expect(row).not.toHaveProperty('user_id')
    expect(row).not.toHaveProperty('revision')
    expect(row).not.toHaveProperty('change_seq')
  })

  it('sends a deleted note as it is, with its date', () => {
    expect(toNoteRow({ ...note, deletedAt: 3000, folderId: null }, device)).toMatchObject({
      deleted_at: 3000,
      folder_id: null,
    })
  })
})

describe('toFolderRow', () => {
  it('uses the names of the table', () => {
    expect(toFolderRow(folder, device)).toEqual({
      id: 'f1',
      name: 'Work',
      parent_id: null,
      color: 'blue',
      created_at: 1000,
      updated_at: 2000,
      deleted_at: null,
      device_id: 'device-1',
      device_name: 'Windows',
    })
  })

  it('sends null for a folder with no color', () => {
    const { color: _color, ...plain } = folder
    void _color
    expect(toFolderRow(plain, device).color).toBeNull()
  })
})

describe('parseNoteRow', () => {
  it('turns what the server sends into the note of this device', () => {
    const row = { ...toNoteRow(note, device), ...server }
    expect(parseNoteRow(row)).toEqual({
      note,
      hasTags: true,
      meta: { revision: 3, changeSeq: 42 },
      device: { id: 'device-1', name: 'Windows' },
    })
  })

  it('reads the tags of the note, leaving out what is not an id', () => {
    const row = { ...toNoteRow(note, device), ...server, tag_ids: ['t1', 5, null, 't2'] }
    const parsed = parseNoteRow(row)
    expect(parsed?.note.tagIds).toEqual(['t1', 't2'])
    expect(parsed?.hasTags).toBe(true)
  })

  it('says so when the row has no list of tags (a server that was not updated)', () => {
    const { tag_ids: _tags, ...row } = { ...toNoteRow(note, device), ...server }
    void _tags
    expect(parseNoteRow(row)).toMatchObject({ hasTags: false, note: { tagIds: [] } })
    expect(parseNoteRow({ ...row, tag_ids: null })?.hasTags).toBe(false)
  })

  it('keeps the exact text of the note', () => {
    const content = 'Line 1\n\n  indented \u{1F600} "quotes" \\ backslash'
    const row = { ...toNoteRow({ ...note, content }, device), ...server }
    expect(parseNoteRow(row)?.note.content).toBe(content)
  })

  it('accepts a row with no device, as one written by something else', () => {
    const { device_id: _a, device_name: _b, ...row } = { ...toNoteRow(note, device), ...server }
    void _a
    void _b
    expect(parseNoteRow(row)?.device).toEqual({ id: null, name: null })
  })

  it.each([
    ['not an object', 'text'],
    ['null', null],
    ['an array', []],
    ['no id', { ...toNoteRow(note, device), ...server, id: undefined }],
    ['an id that is not text', { ...toNoteRow(note, device), ...server, id: 5 }],
    ['no title', { ...toNoteRow(note, device), ...server, title: null }],
    ['no content', { ...toNoteRow(note, device), ...server, content: undefined }],
    ['a folder that is a number', { ...toNoteRow(note, device), ...server, folder_id: 5 }],
    ['a date that is text', { ...toNoteRow(note, device), ...server, updated_at: '2000' }],
    ['a date that is not finite', { ...toNoteRow(note, device), ...server, updated_at: NaN }],
    ['a deleted date that is text', { ...toNoteRow(note, device), ...server, deleted_at: 'x' }],
    ['no revision', { ...toNoteRow(note, device), user_id: 'u1', change_seq: 1 }],
    ['no place in the order', { ...toNoteRow(note, device), user_id: 'u1', revision: 1 }],
  ])('leaves out a row with %s', (_name, row) => {
    expect(parseNoteRow(row)).toBeNull()
  })
})

describe('parseFolderRow', () => {
  it('turns what the server sends into the folder of this device', () => {
    const row = { ...toFolderRow(folder, device), ...server }
    expect(parseFolderRow(row)).toEqual({
      folder,
      meta: { revision: 3, changeSeq: 42 },
      device: { id: 'device-1', name: 'Windows' },
    })
  })

  it('leaves the color out of a folder that has none, like folders made here', () => {
    const { color: _color, ...plain } = folder
    void _color
    const parsed = parseFolderRow({ ...toFolderRow(plain, device), ...server })
    expect(parsed?.folder).toEqual(plain)
    expect(parsed?.folder).not.toHaveProperty('color')
  })

  it('keeps the parent of a subfolder', () => {
    const row = { ...toFolderRow({ ...folder, parentId: 'p1' }, device), ...server }
    expect(parseFolderRow(row)?.folder.parentId).toBe('p1')
  })

  it.each([
    ['not an object', 5],
    ['no name', { ...toFolderRow(folder, device), ...server, name: null }],
    ['a parent that is a number', { ...toFolderRow(folder, device), ...server, parent_id: 1 }],
    ['a color that is a number', { ...toFolderRow(folder, device), ...server, color: 1 }],
    ['a date that is text', { ...toFolderRow(folder, device), ...server, created_at: 'x' }],
    ['no revision', { ...toFolderRow(folder, device), user_id: 'u1', change_seq: 1 }],
  ])('leaves out a row with %s', (_name, row) => {
    expect(parseFolderRow(row)).toBeNull()
  })
})

describe('going there and back', () => {
  it('gives back the same note and the same folder', () => {
    expect(parseNoteRow({ ...toNoteRow(note, device), ...server })?.note).toEqual(note)
    expect(parseFolderRow({ ...toFolderRow(folder, device), ...server })?.folder).toEqual(folder)
  })
})

describe('tags', () => {
  const tag = {
    id: 't1',
    name: 'Travel',
    color: '#22c55e',
    createdAt: 1000,
    updatedAt: 2000,
    deletedAt: null,
  }

  it('turns a tag into a row, with null for no color', () => {
    expect(toTagRow(tag, device)).toEqual({
      id: 't1',
      name: 'Travel',
      color: '#22c55e',
      created_at: 1000,
      updated_at: 2000,
      deleted_at: null,
      device_id: 'device-1',
      device_name: 'Windows',
    })
    expect(toTagRow({ ...tag, color: undefined }, device).color).toBeNull()
  })

  it('turns what the server sends into a tag, with no color key when there is none', () => {
    const row = { ...toTagRow(tag, device), ...server }
    expect(parseTagRow(row)).toEqual({
      tag,
      meta: { revision: 3, changeSeq: 42 },
      device: { id: 'device-1', name: 'Windows' },
    })
    const plain = parseTagRow({ ...row, color: null })
    expect(plain?.tag).not.toHaveProperty('color')
  })

  it.each([
    ['not an object', 'text'],
    ['no name', { ...toTagRow(tag, device), ...server, name: undefined }],
    ['a color that is a number', { ...toTagRow(tag, device), ...server, color: 5 }],
    ['a date that is text', { ...toTagRow(tag, device), ...server, updated_at: 'x' }],
    ['no revision', { ...toTagRow(tag, device), change_seq: 1 }],
  ])('leaves out a row with %s', (_name, row) => {
    expect(parseTagRow(row)).toBeNull()
  })
})
