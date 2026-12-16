import { describe, expect, it } from 'vitest'
import { createNoteImage, markImageDeleted, restoreImage } from './image'

const blob = new Blob(['x'], { type: 'image/jpeg' })

describe('createNoteImage', () => {
  it('builds a live picture with the type of its file', () => {
    expect(createNoteImage({ noteId: 'n', blob, width: 40, height: 30 }, 1000, 'a')).toEqual({
      id: 'a',
      noteId: 'n',
      blob,
      mimeType: 'image/jpeg',
      width: 40,
      height: 30,
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
  })

  it('gives each picture its own id', () => {
    const input = { noteId: 'n', blob, width: 1, height: 1 }
    expect(createNoteImage(input).id).not.toBe(createNoteImage(input).id)
  })
})

describe('markImageDeleted and restoreImage', () => {
  it('marks it as deleted and brings it back', () => {
    const image = createNoteImage({ noteId: 'n', blob, width: 1, height: 1 }, 1000, 'a')
    const deleted = markImageDeleted(image, 2000)
    expect(deleted).toMatchObject({ deletedAt: 2000, updatedAt: 2000 })
    expect(restoreImage(deleted, 3000)).toMatchObject({ deletedAt: null, updatedAt: 3000 })
  })
})
