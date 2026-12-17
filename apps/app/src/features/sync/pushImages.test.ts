import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addImage, deleteImage, undeleteImage } from '../images/operations'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { linkAccount, queueExistingPictures } from './link'
import { listPending } from './pending'
import { pushPending } from './push'
import { RemoteError } from './remote'
import { toImageRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }
// The fake database copies a Blob as an empty object, so a plain object with the same fields stands in.
const blob = { size: 5, type: 'image/png' } as unknown as Blob

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
  await db.conflicts.clear()
})

describe('sending pictures', () => {
  it('sends the file and then the data, and forgets the picture once the server has it', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'With a picture' })
    const image = await addImage({ noteId: note.id, blob, width: 4, height: 3 })

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.files.get(image.id)?.size).toBe(5)
    expect(server.images.get(image.id)).toMatchObject({ note_id: note.id, size: 5, revision: 1 })
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['image', image.id])).toMatchObject({ revision: 1 })
  })

  it('sends the notes before the pictures', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    const note = await addNote({ title: 'Later than the picture' })
    const order: string[] = []
    const remote = {
      ...server.remote,
      pushNote: async (...args: Parameters<typeof server.remote.pushNote>) => {
        order.push('note')
        return server.remote.pushNote(...args)
      },
      uploadImage: async (...args: Parameters<typeof server.remote.uploadImage>) => {
        order.push('file')
        return server.remote.uploadImage(...args)
      },
    }

    await pushPending(remote, device)

    expect(order).toEqual(['note', 'file'])
    expect(server.notes.has(note.id)).toBe(true)
    expect(server.images.has(image.id)).toBe(true)
  })

  it('does not send the data when the file could not be uploaded, and tries again later', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    server.state.failWith = new RemoteError('offline', 'no connection')

    const first = await pushPending(server.remote, device)

    expect(first).toMatchObject({ saved: 0, stopped: 'offline' })
    expect(server.images.size).toBe(0)
    expect((await listPending()).map((change) => change.id)).toEqual([image.id])

    server.state.failWith = null
    const second = await pushPending(server.remote, device)
    expect(second.stopped).toBeNull()
    expect(server.images.has(image.id)).toBe(true)
    expect(await listPending()).toEqual([])
  })

  it('does not lose the picture when the answer about its data is lost', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    // Call 1 is the file, call 2 is the data.
    server.state.loseAnswerOnCall = 2

    const first = await pushPending(server.remote, device)
    expect(first.stopped).toBe('offline')
    expect(server.images.has(image.id)).toBe(true)
    expect(await listPending()).toHaveLength(1)

    server.state.loseAnswerOnCall = null
    expect(await pushPending(server.remote, device)).toMatchObject({ saved: 1, stopped: null })
    expect(server.images.get(image.id)?.revision).toBe(1)
    expect(await listPending()).toEqual([])
  })

  it('only sends the data again when a picture is deleted and restored, not the file', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    await pushPending(server.remote, device)
    let uploads = 0
    const remote = {
      ...server.remote,
      uploadImage: async (...args: Parameters<typeof server.remote.uploadImage>) => {
        uploads += 1
        return server.remote.uploadImage(...args)
      },
    }

    await deleteImage(image.id, image.updatedAt + 10)
    await pushPending(remote, device)
    expect(server.images.get(image.id)).toMatchObject({ deleted_at: image.updatedAt + 10 })

    await undeleteImage(image.id, image.updatedAt + 20)
    await pushPending(remote, device)
    expect(server.images.get(image.id)).toMatchObject({ deleted_at: null, revision: 3 })
    expect(uploads).toBe(0)
  })

  it('follows another device that deleted the picture more recently', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    await pushPending(server.remote, device)
    server.writeImage(
      {
        ...toImageRow(image, other),
        updated_at: image.updatedAt + 500,
        deleted_at: image.updatedAt + 500,
      },
      blob,
    )
    // This device changes it too, but earlier.
    await deleteImage(image.id, image.updatedAt + 100)
    await undeleteImage(image.id, image.updatedAt + 200)

    await pushPending(server.remote, device)

    expect(await db.images.get(image.id)).toMatchObject({
      deletedAt: image.updatedAt + 500,
      updatedAt: image.updatedAt + 500,
    })
    // What the server decided is not sent back.
    expect(await listPending()).toEqual([])
  })

  it('does not undo a change the user made while the picture was being sent', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    await pushPending(server.remote, device)
    await deleteImage(image.id, image.updatedAt + 100)
    const slow = {
      ...server.remote,
      pushImage: async (...args: Parameters<typeof server.remote.pushImage>) => {
        const answer = await server.remote.pushImage(...args)
        // The user brings the picture back while the answer is on its way.
        await undeleteImage(image.id, image.updatedAt + 300)
        return answer
      },
    }

    await pushPending(slow, device)

    expect((await db.images.get(image.id))?.deletedAt).toBeNull()
    expect((await listPending()).map((change) => change.id)).toEqual([image.id])
  })

  it('forgets a picture that is not on this device any more', async () => {
    const server = createFakeRemote()
    const image = await addImage({ noteId: 'n', blob, width: 1, height: 1 })
    await db.images.delete(image.id)

    expect(await pushPending(server.remote, device)).toEqual({
      saved: 0,
      conflicts: 0,
      stopped: null,
    })
    expect(await listPending()).toEqual([])
    expect(server.images.size).toBe(0)
  })
})

describe('linking an account', () => {
  it('sends the pictures that were already on the device', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Old note' })
    const image = await addImage({ noteId: note.id, blob, width: 1, height: 1 })
    await db.pending.clear()

    await linkAccount('ana@example.com')
    await pushPending(server.remote, device)

    expect(server.images.has(image.id)).toBe(true)
    expect(server.files.has(image.id)).toBe(true)
  })
})

describe('pictures saved before they could sync', () => {
  // What a device that was linked long ago has: pictures with nothing written down about them.
  async function oldPicture() {
    const note = await addNote({ title: 'Old note' })
    const image = await addImage({ noteId: note.id, blob, width: 1, height: 1 })
    await db.pending.clear()
    await db.syncState.put({ key: 'linkedAccount', value: 'ana@example.com' })
    return image
  }

  it('are written down once, and then sent', async () => {
    const server = createFakeRemote()
    const image = await oldPicture()

    await queueExistingPictures()
    expect((await listPending()).map((change) => change.id)).toEqual([image.id])

    await pushPending(server.remote, device)
    expect(server.files.has(image.id)).toBe(true)
    expect(server.images.has(image.id)).toBe(true)
  })

  it('are not written down again, so a picture that was sent is not sent twice', async () => {
    const server = createFakeRemote()
    await oldPicture()
    await queueExistingPictures()
    await pushPending(server.remote, device)

    await queueExistingPictures()

    expect(await listPending()).toEqual([])
  })

  it('keeps the place of one that was already waiting', async () => {
    const image = await oldPicture()
    await db.pending.put({ kind: 'image', id: image.id, version: 4, queuedAt: 7 })

    await queueExistingPictures()

    expect(await db.pending.get(['image', image.id])).toMatchObject({ version: 4, queuedAt: 7 })
  })

  it('are not written down again after linking, which already wrote everything down', async () => {
    const server = createFakeRemote()
    const image = await oldPicture()
    await db.syncState.clear()
    await linkAccount('ana@example.com')
    await pushPending(server.remote, device)
    expect(server.images.has(image.id)).toBe(true)

    await queueExistingPictures()

    expect(await listPending()).toEqual([])
  })
})
