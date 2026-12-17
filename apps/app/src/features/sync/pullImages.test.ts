import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addImage, deleteImage, undeleteImage } from '../images/operations'
import { createNoteImage } from '../images/image'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { IMAGES_CURSOR_KEY } from './link'
import { listPending } from './pending'
import { pullChanges } from './pull'
import { pushPending } from './push'
import { toImageRow, toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }
// The fake database copies a Blob as an empty object, so a plain object with the same fields
// stands in.
const file = { size: 5, type: 'image/png' } as unknown as Blob
const theirs = createNoteImage({ noteId: 'n1', blob: file, width: 4, height: 3 }, 1000, 'i1')

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
  await db.conflicts.clear()
})

describe('bringing pictures', () => {
  it('brings a new picture with its file and its data', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), file)

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 1, conflicts: 0, stopped: null })
    expect(await db.images.get('i1')).toMatchObject({
      noteId: 'n1',
      mimeType: 'image/png',
      width: 4,
      height: 3,
      deletedAt: null,
    })
    expect((await db.images.get('i1'))?.blob.size).toBe(5)
    expect(await db.serverRevisions.get(['image', 'i1'])).toMatchObject({ revision: 1 })
    expect((await db.syncState.get(IMAGES_CURSOR_KEY))?.value).toBe('1')
  })

  it('does not write what it brings as a change to send back', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), file)
    await pullChanges(server.remote)
    expect(await listPending()).toEqual([])
  })

  it('writes nothing and keeps its place when the file cannot be downloaded', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), file)
    server.files.delete('i1')

    const summary = await pullChanges(server.remote)

    expect(summary.stopped).toBe('error')
    expect(await db.images.count()).toBe(0)
    expect(await db.syncState.get(IMAGES_CURSOR_KEY)).toBeUndefined()

    server.files.set('i1', file)
    expect(await pullChanges(server.remote)).toMatchObject({ applied: 1, stopped: null })
    expect(await db.images.count()).toBe(1)
  })

  it('stops without a connection and goes on later', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), file)
    // Calls: folders, notes, pictures, then the file.
    server.state.failOnCall = 4

    expect((await pullChanges(server.remote)).stopped).toBe('offline')
    expect(await db.images.count()).toBe(0)

    server.state.failOnCall = null
    expect(await pullChanges(server.remote)).toMatchObject({ applied: 1, stopped: null })
  })

  it('does not accept a file that came incomplete', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), { size: 3, type: 'image/png' } as unknown as Blob)

    const summary = await pullChanges(server.remote)

    expect(summary.stopped).toBe('error')
    expect(await db.images.count()).toBe(0)
  })

  it('does not download again a picture this device already has', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob: file, width: 1, height: 1 })
    await pushPending(server.remote, device)
    let downloads = 0
    const remote = {
      ...server.remote,
      downloadImage: async (id: string) => {
        downloads += 1
        return server.remote.downloadImage(id)
      },
    }

    const summary = await pullChanges(remote)

    expect(downloads).toBe(0)
    expect(summary).toMatchObject({ applied: 0, stopped: null })
    expect(await db.images.get(image.id)).toBeDefined()
  })

  it('follows a deletion that is more recent, and ignores an older one', async () => {
    const server = createFakeRemote()
    server.writeImage(toImageRow(theirs, other), file)
    await pullChanges(server.remote)

    server.writeImage({ ...toImageRow(theirs, other), updated_at: 5000, deleted_at: 5000 }, file)
    await pullChanges(server.remote)
    expect(await db.images.get('i1')).toMatchObject({ deletedAt: 5000, updatedAt: 5000 })

    server.writeImage({ ...toImageRow(theirs, other), updated_at: 2000, deleted_at: null }, file)
    await pullChanges(server.remote)
    expect(await db.images.get('i1')).toMatchObject({ deletedAt: 5000, updatedAt: 5000 })
    expect(await listPending()).toEqual([])
  })

  it('leaves alone a change of this device that was not sent yet', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob: file, width: 1, height: 1 })
    await pushPending(server.remote, device)
    server.writeImage(
      {
        ...toImageRow(image, other),
        updated_at: image.updatedAt + 900,
        deleted_at: image.updatedAt + 900,
      },
      file,
    )
    await deleteImage(image.id, image.updatedAt + 100)
    await undeleteImage(image.id, image.updatedAt + 200)

    await pullChanges(server.remote)

    expect(await db.images.get(image.id)).toMatchObject({
      deletedAt: null,
      updatedAt: image.updatedAt + 200,
    })
    expect(await listPending()).toHaveLength(1)
  })

  it('still brings the notes when a picture fails', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Far away' })
    server.writeNote({ ...toNoteRow(note, other), title: 'Edited there', updated_at: 99999 })
    await db.pending.clear()
    server.writeImage(toImageRow(theirs, other), file)
    server.files.delete('i1')

    const summary = await pullChanges(server.remote)

    expect(summary.stopped).toBe('error')
    expect((await db.notes.get(note.id))?.title).toBe('Edited there')
  })

  it('moves a picture from one device to another through the account', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'With a picture' })
    const image = await addImage({ noteId: note.id, blob: file, width: 4, height: 3 })
    await pushPending(server.remote, device)

    // A second device: empty database.
    await db.notes.clear()
    await db.images.clear()
    await db.pending.clear()
    await db.serverRevisions.clear()
    await db.syncState.clear()
    const summary = await pullChanges(server.remote)

    expect(summary.applied).toBe(2)
    expect(await db.images.get(image.id)).toMatchObject({ noteId: note.id, width: 4, height: 3 })
    expect(await listPending()).toEqual([])
  })
})
