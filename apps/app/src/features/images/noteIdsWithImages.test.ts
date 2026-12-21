import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addImage, deleteImage } from './operations'
import { listNoteIdsWithImages } from './storage'

const blob = new Blob(['picture'], { type: 'image/png' })
const input = (noteId: string) => ({ noteId, blob, width: 20, height: 10 })

beforeEach(async () => {
  await db.images.clear()
})

describe('listNoteIdsWithImages', () => {
  it('lists each note that has a picture once', async () => {
    await addImage(input('n1'))
    await addImage(input('n1'))
    await addImage(input('n2'))
    expect([...(await listNoteIdsWithImages())].sort()).toEqual(['n1', 'n2'])
  })

  it('leaves out a note whose pictures were all deleted', async () => {
    const gone = await addImage(input('n1'))
    await addImage(input('n2'))
    await deleteImage(gone.id)
    expect([...(await listNoteIdsWithImages())]).toEqual(['n2'])
  })
})
