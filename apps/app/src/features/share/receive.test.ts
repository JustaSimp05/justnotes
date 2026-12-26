import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { contentToPlainText, parseContent } from '../editor/content'
import { db } from '../notes/db'
import { createSharedNote } from './receive'

const nothing = { text: '', subject: '', images: [], failed: 0 }
const picture = { data: btoa('not really a picture'), type: 'image/png' }
// Stands for the browser reading a small picture.
const decode = async () => ({
  width: 10,
  height: 10,
  scale: async () => new Blob(['x'], { type: 'image/png' }),
  close: () => {},
})

beforeEach(async () => {
  await Promise.all([db.notes, db.images].map((table) => table.clear()))
})

describe('createSharedNote', () => {
  it('makes a note with the subject, the text and the pictures', async () => {
    const shared = { ...nothing, subject: ' News ', text: 'one\ntwo', images: [picture] }
    const { noteId, failed } = await createSharedNote(shared, decode)

    const note = await db.notes.get(noteId!)
    expect(note?.title).toBe('News')
    expect(contentToPlainText(note!.content)).toContain('one\ntwo')
    const types = parseContent(note!.content).content?.map((node) => node.type)
    expect(types).toEqual(['paragraph', 'paragraph', 'image', 'paragraph'])
    expect(await db.images.where('noteId').equals(noteId!).count()).toBe(1)
    expect(failed).toBe(0)
  })

  it('counts the pictures it cannot read and keeps the text', async () => {
    const broken = async () => {
      throw new Error('broken')
    }
    const shared = { ...nothing, text: 'still here', images: [picture], failed: 1 }
    const { noteId, failed } = await createSharedNote(shared, broken)

    expect(failed).toBe(2)
    expect(contentToPlainText((await db.notes.get(noteId!))!.content)).toBe('still here')
  })

  it('makes no note when there is nothing', async () => {
    expect(await createSharedNote(nothing)).toEqual({ noteId: null, failed: 0 })
    expect(await db.notes.count()).toBe(0)
  })
})
