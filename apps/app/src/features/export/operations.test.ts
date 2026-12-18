import 'fake-indexeddb/auto'
import { strFromU8, unzipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/react'
import { saveImage } from '../images/storage'
import type { NoteImage } from '../images/types'
import { db } from '../notes/db'
import { createNote } from '../notes/note'
import { saveNote } from '../notes/storage'
import { exportNoteAsMarkdown } from './operations'

// The fake database turns a Blob of the test environment into an empty object, so the pictures
// are made with the Blob of node, which it keeps whole.
const nodeBuffer = 'node:buffer'
const { Blob: NodeBlob } = (await import(/* @vite-ignore */ nodeBuffer)) as {
  Blob: new (parts: Uint8Array[], options: { type: string }) => Blob
}

const doc = (...content: JSONContent[]): string => JSON.stringify({ type: 'doc', content })
const text = (value: string): JSONContent => ({
  type: 'paragraph',
  content: [{ type: 'text', text: value }],
})
const picture = (imageId: string, caption = ''): JSONContent => ({
  type: 'image',
  attrs: { imageId, caption },
})

function image(
  id: string,
  noteId: string,
  bytes: number[],
  extra: Partial<NoteImage> = {},
): NoteImage {
  return {
    id,
    noteId,
    blob: new NodeBlob([new Uint8Array(bytes)], { type: 'image/png' }),
    mimeType: 'image/png',
    width: 2,
    height: 2,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...extra,
  }
}

beforeEach(async () => {
  await db.notes.clear()
  await db.images.clear()
})

describe('exportNoteAsMarkdown', () => {
  it('gives a plain .md file when the note has no pictures', async () => {
    await saveNote(createNote({ title: 'Ideas / today', content: doc(text('Hello')) }, 1, 'n1'))
    const result = await exportNoteAsMarkdown('n1')
    expect(result?.fileName).toBe('Ideas - today.md')
    expect(result?.mimeType).toBe('text/markdown')
    expect(result?.pictures).toBe(0)
    expect(strFromU8(result?.bytes ?? new Uint8Array())).toBe('# Ideas / today\n\nHello\n')
  })

  it('gives a .zip with the text and the pictures when the note has pictures', async () => {
    await saveNote(
      createNote({ title: 'Trip', content: doc(text('Look'), picture('p1', 'The sea')) }, 1, 'n1'),
    )
    await saveImage(image('p1', 'n1', [1, 2, 3, 4]))
    const result = await exportNoteAsMarkdown('n1')
    expect(result?.fileName).toBe('Trip.zip')
    expect(result?.mimeType).toBe('application/zip')
    expect(result?.pictures).toBe(1)
    const files = unzipSync(result?.bytes ?? new Uint8Array())
    expect(Object.keys(files).sort()).toEqual(['Trip.md', 'images/p1.png'])
    expect(strFromU8(files['Trip.md'])).toBe('# Trip\n\nLook\n\n![The sea](images/p1.png)\n')
    expect(Array.from(files['images/p1.png'])).toEqual([1, 2, 3, 4])
  })

  it('leaves out a picture that is deleted, missing or from another note, keeping its caption', async () => {
    await saveNote(
      createNote(
        {
          title: 'T',
          content: doc(
            picture('gone', 'Deleted one'),
            picture('none', 'Missing one'),
            picture('other', 'Not mine'),
          ),
        },
        1,
        'n1',
      ),
    )
    await saveImage(image('gone', 'n1', [1], { deletedAt: 5 }))
    await saveImage(image('other', 'n2', [2]))
    const result = await exportNoteAsMarkdown('n1')
    expect(result?.fileName).toBe('T.md')
    expect(strFromU8(result?.bytes ?? new Uint8Array())).toBe(
      '# T\n\nDeleted one\n\nMissing one\n\nNot mine\n',
    )
  })

  it('names a note without title "note" and keeps the note untouched', async () => {
    const note = createNote({ content: doc(text('x')) }, 1, 'n1')
    await saveNote(note)
    const result = await exportNoteAsMarkdown('n1')
    expect(result?.fileName).toBe('note.md')
    expect(await db.notes.get('n1')).toEqual(note)
  })

  it('gives null for a note that does not exist', async () => {
    expect(await exportNoteAsMarkdown('nope')).toBeNull()
  })
})
