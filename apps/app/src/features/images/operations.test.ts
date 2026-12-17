import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import {
  addImage,
  addImageFromFile,
  deleteImage,
  deleteNoteImages,
  restoreNoteImages,
  undeleteImage,
} from './operations'
import { getImage, listNoteImages } from './storage'

const blob = new Blob(['picture'], { type: 'image/png' })
const input = (noteId: string) => ({ noteId, blob, width: 20, height: 10 })

beforeEach(async () => {
  await db.images.clear()
})

describe('addImage and storage', () => {
  it('saves a picture and reads it back with its file', async () => {
    const image = await addImage(input('n1'))
    const stored = await getImage(image.id)
    expect(stored).toMatchObject({ noteId: 'n1', mimeType: 'image/png', width: 20, height: 10 })
    // The fake database of the tests copies a Blob as an empty object, so the file itself is
    // checked in a real browser.
    expect(stored?.blob).toBeDefined()
  })

  it('lists only the live pictures of that note, oldest first', async () => {
    const first = await addImage(input('n1'))
    await new Promise((resolve) => setTimeout(resolve, 2))
    const second = await addImage(input('n1'))
    await addImage(input('n2'))
    const gone = await addImage(input('n1'))
    await deleteImage(gone.id)
    expect((await listNoteImages('n1')).map((image) => image.id)).toEqual([first.id, second.id])
  })
})

describe('deleteImage and undeleteImage', () => {
  it('keeps a deleted picture, so it can be brought back', async () => {
    const image = await addImage(input('n1'))
    expect((await deleteImage(image.id, 5000))?.deletedAt).toBe(5000)
    expect((await getImage(image.id))?.deletedAt).toBe(5000)
    expect(await listNoteImages('n1')).toEqual([])

    expect((await undeleteImage(image.id, 6000))?.deletedAt).toBeNull()
    expect(await listNoteImages('n1')).toHaveLength(1)
  })

  it('does nothing for an unknown, already deleted or live picture', async () => {
    expect(await deleteImage('missing')).toBeUndefined()
    expect(await undeleteImage('missing')).toBeUndefined()
    const image = await addImage(input('n1'))
    expect(await undeleteImage(image.id)).toBeUndefined()
    await deleteImage(image.id)
    expect(await deleteImage(image.id)).toBeUndefined()
  })
})

describe('deleteNoteImages', () => {
  it('sends every live picture of the note to the trash and returns them', async () => {
    const a = await addImage(input('n1'))
    const b = await addImage(input('n1'))
    const other = await addImage(input('n2'))
    const deleted = await deleteNoteImages('n1', 7000)
    expect(deleted.map((image) => image.id).sort()).toEqual([a.id, b.id].sort())
    expect(await listNoteImages('n1')).toEqual([])
    expect(await listNoteImages('n2')).toHaveLength(1)
    expect((await getImage(other.id))?.deletedAt).toBeNull()
  })

  it('leaves alone the pictures that were already deleted earlier', async () => {
    const early = await addImage(input('n1'))
    await deleteImage(early.id, 1000)
    const alive = await addImage(input('n1'))
    const deleted = await deleteNoteImages('n1', 9000)
    expect(deleted.map((image) => image.id)).toEqual([alive.id])
    expect((await getImage(early.id))?.deletedAt).toBe(1000)
  })
})

describe('addImageFromFile', () => {
  const decoder = async () => ({
    width: 30,
    height: 20,
    scale: async () => new Blob(['s']),
    close: () => {},
  })

  it('stores the file as a picture of the note with its size', async () => {
    const file = new Blob(['p'], { type: 'image/png' })
    const image = await addImageFromFile('n1', file, decoder)
    expect(await getImage(image.id)).toMatchObject({
      noteId: 'n1',
      mimeType: 'image/png',
      width: 30,
      height: 20,
    })
  })

  it('stores nothing for a file that is not a picture', async () => {
    await expect(
      addImageFromFile('n1', new Blob(['t'], { type: 'text/plain' }), decoder),
    ).rejects.toMatchObject({ code: 'not-image' })
    expect(await db.images.count()).toBe(0)
  })
})

describe('restoreNoteImages', () => {
  it('brings back the pictures that were deleted together with the note', async () => {
    const a = await addImage(input('n1'))
    const b = await addImage(input('n1'))
    await deleteNoteImages('n1', 9000)
    const restored = await restoreNoteImages('n1', 9000, 12000)
    expect(restored.map((image) => image.id).sort()).toEqual([a.id, b.id].sort())
    expect(await listNoteImages('n1')).toHaveLength(2)
    expect((await getImage(a.id))?.updatedAt).toBe(12000)
  })

  it('keeps removed a picture that the user removed on its own before', async () => {
    const early = await addImage(input('n1'))
    await deleteImage(early.id, 1000)
    const alive = await addImage(input('n1'))
    await deleteNoteImages('n1', 9000)
    const restored = await restoreNoteImages('n1', 9000, 12000)
    expect(restored.map((image) => image.id)).toEqual([alive.id])
    expect((await getImage(early.id))?.deletedAt).toBe(1000)
  })

  it('does not touch the pictures of other notes', async () => {
    await addImage(input('n1'))
    const other = await addImage(input('n2'))
    await deleteNoteImages('n2', 9000)
    await restoreNoteImages('n1', 9000, 12000)
    expect((await getImage(other.id))?.deletedAt).toBe(9000)
  })
})
