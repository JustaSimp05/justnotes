import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { listPending } from '../sync/pending'
import { pushPending } from '../sync/push'
import { addImage, deleteImage, undeleteImage } from './operations'

const blob = new Blob(['x'], { type: 'image/png' })

beforeEach(async () => {
  await db.notes.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
})

async function imageChanges() {
  return (await listPending()).filter((change) => change.kind === 'image')
}

describe('pictures in the list of changes to send', () => {
  it('writes down a new picture', async () => {
    const image = await addImage({ noteId: 'n1', blob, width: 2, height: 2 })
    expect(await imageChanges()).toEqual([expect.objectContaining({ id: image.id, version: 1 })])
  })

  it('counts a deletion and a restore as changes of the same picture', async () => {
    const image = await addImage({ noteId: 'n1', blob, width: 2, height: 2 })
    await deleteImage(image.id)
    await undeleteImage(image.id)
    expect(await imageChanges()).toEqual([expect.objectContaining({ id: image.id, version: 3 })])
  })

  it('writes down the pictures of a note that goes to the trash', async () => {
    const note = await addNote({ title: 'With pictures' })
    const one = await addImage({ noteId: note.id, blob, width: 2, height: 2 })
    const two = await addImage({ noteId: note.id, blob, width: 2, height: 2 })
    await db.pending.clear()

    await deleteNote(note.id)

    expect((await imageChanges()).map((change) => change.id).sort()).toEqual(
      [one.id, two.id].sort(),
    )
  })

  it('does not write down anything when the picture was not saved', async () => {
    expect(await deleteImage('missing')).toBeUndefined()
    expect(await imageChanges()).toEqual([])
  })

  it('keeps them waiting while pictures cannot be sent yet, and sends the rest', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Note' })
    const image = await addImage({ noteId: note.id, blob, width: 2, height: 2 })

    const summary = await pushPending(server.remote, { id: 'device-1', name: 'Windows' })

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.has(note.id)).toBe(true)
    expect(await imageChanges()).toEqual([expect.objectContaining({ id: image.id })])
  })
})
