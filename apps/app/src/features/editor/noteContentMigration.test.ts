import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { createNote } from '../notes/note'
import { addNote, editNote } from '../notes/operations'
import { getNote, saveNote } from '../notes/storage'
import {
  contentToPlainText,
  emptyDocument,
  parseContent,
  plainTextToDocument,
  serializeContent,
} from './content'

beforeEach(async () => {
  await db.notes.clear()
})

describe('notes created before the rich editor', () => {
  it('stay as plain text in the database until they are edited', async () => {
    await saveNote(createNote({ title: 'Old', content: 'Buy milk' }, 1000, 'a'))
    const stored = await getNote('a')
    expect(stored?.content).toBe('Buy milk')
    expect(parseContent(stored?.content ?? '')).toEqual(plainTextToDocument('Buy milk'))
  })

  it('keep every line, including blank ones, when they are saved as editor JSON', async () => {
    const original = 'first\n\nthird'
    await saveNote(createNote({ content: original }, 1000, 'a'))
    const stored = await getNote('a')
    const document = parseContent(stored?.content ?? '')
    await editNote('a', { content: serializeContent(document) }, 2000)
    const migrated = await getNote('a')
    expect(migrated?.content.startsWith('{')).toBe(true)
    expect(contentToPlainText(migrated?.content ?? '')).toBe(original)
  })

  it('keep their text and gain formatting when edited in the editor', async () => {
    await saveNote(createNote({ title: 'Old', content: 'Buy milk' }, 1000, 'a'))
    const document = parseContent('Buy milk')
    const edited = {
      ...document,
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Shopping' }] },
        ...(document.content ?? []),
      ],
    }
    await editNote('a', { content: serializeContent(edited) }, 2000)
    const stored = await getNote('a')
    expect(stored?.title).toBe('Old')
    expect(parseContent(stored?.content ?? '')).toEqual(edited)
    expect(contentToPlainText(stored?.content ?? '')).toBe('Shopping\nBuy milk')
  })

  it('that start with a brace are still read as plain text', async () => {
    await saveNote(createNote({ content: '{todo} call Ana' }, 1000, 'a'))
    const stored = await getNote('a')
    expect(contentToPlainText(stored?.content ?? '')).toBe('{todo} call Ana')
  })
})

describe('new notes', () => {
  it('start as an empty document and save editor JSON after the first edit', async () => {
    const note = await addNote()
    expect(parseContent(note.content)).toEqual(emptyDocument())
    const document = plainTextToDocument('Hello')
    await editNote(note.id, { content: serializeContent(document) })
    const stored = await getNote(note.id)
    expect(parseContent(stored?.content ?? '')).toEqual(document)
    expect(contentToPlainText(stored?.content ?? '')).toBe('Hello')
  })

  it('keep a checklist and its checked state after saving and reading again', async () => {
    const note = await addNote()
    const document = {
      type: 'doc',
      content: [
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              attrs: { checked: true },
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Done' }] }],
            },
          ],
        },
      ],
    }
    await editNote(note.id, { content: serializeContent(document) })
    const stored = await getNote(note.id)
    expect(parseContent(stored?.content ?? '')).toEqual(document)
  })
})
