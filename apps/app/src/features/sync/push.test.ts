import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addImage } from '../images/operations'
import { addNote, deleteNote, editNote, purgeNote } from '../notes/operations'
import { FILES_TO_REMOVE_KEY, IMAGES_CURSOR_KEY } from './link'
import { listPending } from './pending'
import { pushPending } from './push'
import { RemoteError } from './remote'
import { toNoteRow } from './rows'
import { movePinnedNote, pinNote, unpinNote } from '../pins/operations'
import { addTagNamedToNote, changeTagColor, createTagNamed } from '../tags/operations'

const device = { id: 'device-1', name: 'Windows' }

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.tags.clear()
  await db.pins.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.purges.clear()
  await db.syncState.clear()
})

describe('pushPending', () => {
  it('sends what changed and forgets it once the server has it', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A', content: 'Text' })
    const folder = await addFolder({ name: 'F' })

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.notes.get(note.id)).toMatchObject({
      title: 'A',
      content: 'Text',
      device_id: 'device-1',
      device_name: 'Windows',
    })
    expect(server.folders.get(folder.id)?.name).toBe('F')
    expect(await listPending()).toEqual([])
  })

  it('remembers the revision the server gave, to send the next edit on top of it', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 1 })

    await editNote(note.id, { title: 'B' })
    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.get(note.id)).toMatchObject({ title: 'B', revision: 2 })
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 2 })
  })

  it('sends a deleted note as deleted, not as gone', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    expect(server.notes.get(note.id)?.deleted_at).not.toBeNull()
  })

  it('does nothing when nothing changed', async () => {
    const server = createFakeRemote()
    expect(await pushPending(server.remote, device)).toEqual({
      saved: 0,
      conflicts: 0,
      stopped: null,
    })
    expect(server.state.calls).toBe(0)
  })
})

describe('without a connection', () => {
  it('stops, keeps everything on the list and loses nothing', async () => {
    const server = createFakeRemote()
    server.state.failWith = new RemoteError('offline', 'no internet')
    await addNote({ title: 'A' })
    await addNote({ title: 'B' })

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 0, conflicts: 0, stopped: 'offline' })
    expect(await listPending()).toHaveLength(2)
    expect(await db.notes.count()).toBe(2)
  })

  it('sends the rest when the connection comes back', async () => {
    const server = createFakeRemote()
    await addNote({ title: 'A' })
    await addNote({ title: 'B' })
    await addNote({ title: 'C' })
    // The connection fails on the second one.
    server.state.failOnCall = 2

    const first = await pushPending(server.remote, device)
    expect(first).toEqual({ saved: 1, conflicts: 0, stopped: 'offline' })
    expect(await listPending()).toHaveLength(2)

    const second = await pushPending(server.remote, device)
    expect(second).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.notes.size).toBe(3)
    expect(await listPending()).toEqual([])
  })

  it('does not duplicate or conflict when the answer was lost but the server did write', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    server.state.loseAnswerOnCall = 1

    const first = await pushPending(server.remote, device)
    expect(first.stopped).toBe('offline')
    expect(server.notes.size).toBe(1)
    expect(await listPending()).toHaveLength(1)

    // The retry sends the same content on the same base: the server says saved, not conflict.
    const second = await pushPending(server.remote, device)
    expect(second).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.size).toBe(1)
    expect(server.notes.get(note.id)?.revision).toBe(1)
    expect(await listPending()).toEqual([])
  })

  it('says why it stopped when the session is not valid', async () => {
    const server = createFakeRemote()
    server.state.failWith = new RemoteError('auth', 'expired')
    await addNote({ title: 'A' })
    expect((await pushPending(server.remote, device)).stopped).toBe('auth')
    expect(await listPending()).toHaveLength(1)
  })

  it('treats a bad answer of the server as an error and keeps the change', async () => {
    const server = createFakeRemote()
    server.state.failWith = new RemoteError('server', 'weird')
    await addNote({ title: 'A' })
    expect((await pushPending(server.remote, device)).stopped).toBe('error')
    expect(await listPending()).toHaveLength(1)
  })
})

describe('when another device changed the same thing', () => {
  it('does not overwrite it: it holds the change and keeps both versions', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)

    // Another device edits the note on the server, and this one edits it without knowing.
    server.writeNote({ ...toNoteRow(note, { id: 'device-2', name: 'Android' }), title: 'Theirs' })
    await editNote(note.id, { title: 'Mine, edited' })

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 0, conflicts: 1, stopped: null })
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
    expect((await db.notes.get(note.id))?.title).toBe('Mine, edited')
    const [held] = await listPending()
    expect(held).toMatchObject({ kind: 'note', id: note.id, held: true })
  })

  it('does not try again while it is held, and goes on with the rest', async () => {
    const server = createFakeRemote()
    const conflicted = await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)
    server.writeNote({
      ...toNoteRow(conflicted, { id: 'device-2', name: 'Android' }),
      title: 'Theirs',
    })
    await editNote(conflicted.id, { title: 'Mine, edited' })
    await pushPending(server.remote, device)

    const other = await addNote({ title: 'Other' })
    server.state.calls = 0
    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.state.calls).toBe(1)
    expect(server.notes.get(other.id)?.title).toBe('Other')
    expect(server.notes.get(conflicted.id)?.title).toBe('Theirs')
  })

  it('keeps it held after more edits on this device', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, { id: 'device-2', name: 'Android' }), title: 'Theirs' })
    await editNote(note.id, { title: 'Edit 1' })
    await pushPending(server.remote, device)
    await editNote(note.id, { title: 'Edit 2' })

    expect(await pushPending(server.remote, device)).toEqual({
      saved: 0,
      conflicts: 0,
      stopped: null,
    })
    expect((await listPending())[0]).toMatchObject({ held: true, version: 2 })
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
  })

  it('treats a note that exists on the server and was never sent from here as a conflict', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Local' })
    server.writeNote({ ...toNoteRow(note, { id: 'device-2', name: 'Android' }), title: 'Remote' })

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 0, conflicts: 1, stopped: null })
    expect(server.notes.get(note.id)?.title).toBe('Remote')
  })

  it('does not call it a conflict when both devices have the very same note', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Same' })
    server.writeNote(toNoteRow(note, { id: 'device-2', name: 'Android' }))

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 1 })
  })
})

describe('edits made while sending', () => {
  it('keeps the thing on the list when it changed again during the send', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'First' })
    const original = server.remote.pushNote
    // The user edits again while the request is on its way.
    server.remote.pushNote = async (row, base) => {
      const result = await original(row, base)
      await editNote(note.id, { title: 'Second' })
      return result
    }

    await pushPending(server.remote, device)
    // The note, and the version of how it was.
    expect((await listPending()).map((change) => change.kind).sort()).toEqual([
      'note',
      'noteVersion',
    ])

    server.remote.pushNote = original
    await pushPending(server.remote, device)
    expect(server.notes.get(note.id)?.title).toBe('Second')
    expect(await listPending()).toEqual([])
  })

  it('forgets a change whose note is not on this device any more', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await db.notes.delete(note.id)
    expect(await pushPending(server.remote, device)).toEqual({
      saved: 0,
      conflicts: 0,
      stopped: null,
    })
    expect(await listPending()).toEqual([])
    expect(server.state.calls).toBe(0)
  })
})

describe('pushPending with notes deleted for good', () => {
  async function sendThenPurge() {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    return { server, note }
  }

  it('tells the server, which deletes the note, and forgets the order', async () => {
    const { server, note } = await sendThenPurge()
    await purgeNote(note.id)
    const summary = await pushPending(server.remote, device)
    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.has(note.id)).toBe(false)
    expect(server.purgedNotes.has(note.id)).toBe(true)
    expect(await db.purges.count()).toBe(0)
  })

  it('removes the data of the pictures from the server', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    const image = await addImage({
      noteId: note.id,
      blob: { size: 5, type: 'image/png' } as unknown as Blob,
      width: 1,
      height: 1,
    })
    await pushPending(server.remote, device)
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    await purgeNote(note.id)
    await pushPending(server.remote, device)
    expect(server.images.has(image.id)).toBe(false)
    // The file goes too, and there is nothing left to do.
    expect(server.files.has(image.id)).toBe(false)
    expect(server.purgedFiles.size).toBe(0)
    expect(await db.syncState.get(FILES_TO_REMOVE_KEY)).toBeUndefined()
  })

  it('tries again to remove the files when the connection fails in the middle', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    const image = await addImage({
      noteId: note.id,
      blob: { size: 5, type: 'image/png' } as unknown as Blob,
      width: 1,
      height: 1,
    })
    await pushPending(server.remote, device)
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    await purgeNote(note.id)
    // The order reaches the server, and the connection is lost when removing the files.
    server.state.failOnCall = server.state.calls + 2
    const summary = await pushPending(server.remote, device)
    expect(summary.stopped).toBe('offline')
    expect(server.files.has(image.id)).toBe(true)
    expect((await db.syncState.get(FILES_TO_REMOVE_KEY))?.value).toBe('1')
    expect(await db.purges.count()).toBe(0)

    await pushPending(server.remote, device)
    expect(server.files.has(image.id)).toBe(false)
    expect(await db.syncState.get(FILES_TO_REMOVE_KEY)).toBeUndefined()
  })

  it('does not ask the server about files when no note was deleted for good', async () => {
    const server = createFakeRemote()
    await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    expect(server.state.calls).toBe(1)
  })

  it('works when the move to the trash never reached the server', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    // Deleted and deleted for good with no connection in between.
    await deleteNote(note.id, Date.now() + 10)
    await purgeNote(note.id)
    await pushPending(server.remote, device)
    expect(server.notes.has(note.id)).toBe(false)
    expect(server.purgedNotes.has(note.id)).toBe(true)
  })

  it('keeps the order when there is no connection and sends it later', async () => {
    const { server, note } = await sendThenPurge()
    await purgeNote(note.id)
    server.state.failWith = new RemoteError('offline', 'down')
    const summary = await pushPending(server.remote, device)
    expect(summary.stopped).toBe('offline')
    expect(await db.purges.count()).toBe(1)
    server.state.failWith = null
    await pushPending(server.remote, device)
    expect(await db.purges.count()).toBe(0)
    expect(server.notes.has(note.id)).toBe(false)
  })

  it('is safe to repeat when the answer was lost', async () => {
    const { server, note } = await sendThenPurge()
    await purgeNote(note.id)
    server.state.loseAnswerOnCall = server.state.calls + 1
    expect((await pushPending(server.remote, device)).stopped).toBe('offline')
    expect(await db.purges.count()).toBe(1)
    await pushPending(server.remote, device)
    expect(await db.purges.count()).toBe(0)
    expect(server.purgedNotes.has(note.id)).toBe(true)
  })

  it('brings the note back when it was brought back from the trash on another device', async () => {
    const { server, note } = await sendThenPurge()
    const image = await addImage({
      noteId: note.id,
      blob: { size: 5, type: 'image/png' } as unknown as Blob,
      width: 1,
      height: 1,
    })
    await purgeNote(note.id, Date.now())
    await db.serverRevisions.put({ kind: 'image', id: image.id, revision: 2 })
    await db.syncState.put({ key: IMAGES_CURSOR_KEY, value: '42' })
    // Another device brought the note back, after it was deleted here.
    const stored = server.notes.get(note.id)
    expect(stored).toBeDefined()
    server.writeNote({
      ...(stored as NonNullable<typeof stored>),
      deleted_at: null,
      updated_at: (stored?.updated_at ?? 0) + 1000,
    })
    // This device believes the note was deleted a moment ago.
    await db.purges.update(note.id, { deletedAt: stored?.updated_at ?? 0 })

    await pushPending(server.remote, device)

    expect(server.notes.has(note.id)).toBe(true)
    expect((await db.notes.get(note.id))?.deletedAt).toBeNull()
    expect(await db.purges.count()).toBe(0)
    expect(await db.serverRevisions.get(['image', image.id])).toBeUndefined()
    expect((await db.syncState.get(IMAGES_CURSOR_KEY))?.value).toBe('0')
    expect((await db.serverRevisions.get(['note', note.id]))?.revision).toBe(
      server.notes.get(note.id)?.revision,
    )
  })
})

describe('pushPending when the server says the note was deleted for good', () => {
  const standIn = { size: 5, type: 'image/png' } as unknown as Blob

  function purgedOnServer(server: ReturnType<typeof createFakeRemote>, id: string) {
    server.purgedNotes.set(id, { change_seq: 1 })
  }

  it('drops a note that is in the trash here, with its pictures and what waited about them', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    const image = await addImage({ noteId: note.id, blob: standIn, width: 1, height: 1 })
    await deleteNote(note.id)
    purgedOnServer(server, note.id)

    const summary = await pushPending(server.remote, device)

    expect(summary.stopped).toBeNull()
    expect(await db.notes.get(note.id)).toBeUndefined()
    expect(await db.images.get(image.id)).toBeUndefined()
    expect(await listPending()).toEqual([])
  })

  it('keeps a note that is alive here as a new note, with all its text', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine', content: 'Written offline' })
    purgedOnServer(server, note.id)

    await pushPending(server.remote, device)

    expect(await db.notes.get(note.id)).toBeUndefined()
    const notes = await db.notes.toArray()
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ title: 'Mine', content: 'Written offline', deletedAt: null })
    expect(notes[0]?.id).not.toBe(note.id)
    expect(await listPending()).toEqual([
      expect.objectContaining({ kind: 'note', id: notes[0]?.id }),
    ])
  })

  it('sends the new note on the next round, and nothing about the old one', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    purgedOnServer(server, note.id)
    await pushPending(server.remote, device)
    const copy = (await db.notes.toArray())[0]

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.has(note.id)).toBe(false)
    expect(server.notes.get(copy?.id ?? '')?.title).toBe('Mine')
    expect(await listPending()).toEqual([])
  })

  it('gives the pictures of the kept note new ids and points the text at them', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    const image = await addImage({ noteId: note.id, blob: standIn, width: 1, height: 1 })
    const removed = await addImage({ noteId: note.id, blob: standIn, width: 1, height: 1 })
    await db.images.update(removed.id, { deletedAt: 1500 })
    await db.notes.update(note.id, { content: `{"image":"${image.id}"}` })
    purgedOnServer(server, note.id)

    await pushPending(server.remote, device)

    const copy = (await db.notes.toArray())[0]
    const pictures = await db.images.toArray()
    expect(pictures).toHaveLength(1)
    expect(pictures[0]?.id).not.toBe(image.id)
    expect(pictures[0]?.noteId).toBe(copy?.id)
    expect(copy?.content).toBe(`{"image":"${pictures[0]?.id}"}`)
    expect(await db.images.get(image.id)).toBeUndefined()
    expect(await db.images.get(removed.id)).toBeUndefined()

    await pushPending(server.remote, device)
    expect(server.images.has(pictures[0]?.id ?? '')).toBe(true)
    expect(server.files.has(pictures[0]?.id ?? '')).toBe(true)
  })

  it('drops a picture whose note is in the trash here', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pushPending(server.remote, device)
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    const image = await addImage({ noteId: note.id, blob: standIn, width: 1, height: 1 })
    purgedOnServer(server, note.id)
    // The note itself has nothing waiting: only the picture is sent.
    await pushPending(server.remote, device)
    expect(await db.images.get(image.id)).toBeUndefined()
    expect(await listPending()).toEqual([])
  })

  it('keeps a note as a new one when only its picture is refused', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)
    await addImage({ noteId: note.id, blob: standIn, width: 1, height: 1 })
    purgedOnServer(server, note.id)
    await pushPending(server.remote, device)
    const notes = await db.notes.toArray()
    expect(notes).toHaveLength(1)
    expect(notes[0]?.id).not.toBe(note.id)
    expect((await db.images.toArray())[0]?.noteId).toBe(notes[0]?.id)
  })
})

describe('tags', () => {
  async function tagOf(name: string) {
    const result = await createTagNamed(name)
    if (!result.ok) throw new Error(result.reason)
    return result.tag
  }

  it('sends a new tag and forgets it once the server has it', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.tags.get(tag.id)).toMatchObject({ name: 'Travel', color: null, revision: 1 })
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['tag', tag.id])).toMatchObject({ revision: 1 })
  })

  it('sends the ids of the tags of a note, after the tags themselves', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    const added = await addTagNamedToNote(note.id, 'Travel')
    const id = added.ok ? added.tag.id : ''

    await pushPending(server.remote, device)

    expect(server.tags.has(id)).toBe(true)
    expect(server.notes.get(note.id)?.tag_ids).toEqual([id])
  })

  it('sends the change of a color', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')
    await pushPending(server.remote, device)
    await changeTagColor(tag.id, '#22c55e', Date.now() + 1000)

    await pushPending(server.remote, device)

    expect(server.tags.get(tag.id)).toMatchObject({ color: '#22c55e', revision: 2 })
  })

  it('follows the server when it has a more recent change of the tag', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')
    server.writeTag({
      id: tag.id,
      name: 'Theirs',
      color: '#22c55e',
      created_at: tag.createdAt,
      updated_at: tag.updatedAt + 5000,
      deleted_at: null,
      device_id: 'device-2',
      device_name: 'Android',
    })

    await pushPending(server.remote, device)

    expect(await db.tags.get(tag.id)).toMatchObject({ name: 'Theirs', color: '#22c55e' })
    expect(await listPending()).toEqual([])
  })

  it('does not overwrite a more recent tag of the server with an older one', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')
    server.writeTag({
      id: tag.id,
      name: 'Theirs',
      color: null,
      created_at: tag.createdAt,
      updated_at: tag.updatedAt + 5000,
      deleted_at: null,
      device_id: 'device-2',
      device_name: 'Android',
    })
    await pushPending(server.remote, device)
    expect(server.tags.get(tag.id)?.name).toBe('Theirs')
  })

  it('does not follow the server if the tag changed here while it was being sent', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')
    server.writeTag({
      id: tag.id,
      name: 'Theirs',
      color: null,
      created_at: tag.createdAt,
      updated_at: tag.updatedAt + 5000,
      deleted_at: null,
      device_id: 'device-2',
      device_name: 'Android',
    })
    const originalPush = server.remote.pushTag
    server.remote.pushTag = async (row) => {
      const answer = await originalPush(row)
      await changeTagColor(tag.id, '#112233', Date.now() + 9000)
      return answer
    }

    await pushPending(server.remote, device)

    expect((await db.tags.get(tag.id))?.color).toBe('#112233')
    expect((await listPending()).map((change) => change.kind)).toEqual(['tag'])
  })

  it('sends a deleted tag as deleted', async () => {
    const server = createFakeRemote()
    const tag = await tagOf('Travel')
    await pushPending(server.remote, device)
    const { deleteTag } = await import('../tags/operations')
    await deleteTag(tag.id, Date.now() + 1000)

    await pushPending(server.remote, device)

    expect(server.tags.get(tag.id)?.deleted_at).not.toBeNull()
  })

  it('keeps the tags on the list, and sends the notes, when the server has no tags yet', async () => {
    const server = createFakeRemote()
    server.state.withoutTags = true
    const note = await addNote({ title: 'A' })
    await addTagNamedToNote(note.id, 'Travel')

    const summary = await pushPending(server.remote, device)

    expect(summary.stopped).toBeNull()
    expect(server.notes.has(note.id)).toBe(true)
    expect((await listPending()).map((change) => change.kind)).toEqual(['tag'])
    expect((await db.notes.get(note.id))?.tagIds).toHaveLength(1)
  })

  it('stops and keeps the tags on the list when there is no connection', async () => {
    const server = createFakeRemote()
    await tagOf('Travel')
    server.state.failWith = new RemoteError('offline', 'lost')
    expect((await pushPending(server.remote, device)).stopped).toBe('offline')
    expect(await listPending()).toHaveLength(1)
  })
})

describe('pins', () => {
  async function pinned(title: string) {
    const note = await addNote({ title })
    await pinNote(note.id)
    return note
  }

  it('sends a new pin and forgets it once the server has it', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.pins.get(note.id)).toMatchObject({
      pin_rank: 0,
      deleted_at: null,
      device_id: 'device-1',
    })
    expect(await listPending()).toEqual([])
  })

  it('does not change the note when the pin changes, so it never makes a conflict', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    await pushPending(server.remote, device)
    const revision = server.notes.get(note.id)?.revision

    await unpinNote(note.id, Date.now() + 1000)
    await pinNote(note.id, Date.now() + 2000)
    const summary = await pushPending(server.remote, device)

    expect(summary.conflicts).toBe(0)
    expect(server.notes.get(note.id)?.revision).toBe(revision)
  })

  it('sends a pin that was taken off as taken off', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    await pushPending(server.remote, device)

    await unpinNote(note.id, Date.now() + 1000)
    await pushPending(server.remote, device)

    expect(server.pins.get(note.id)?.deleted_at).not.toBeNull()
  })

  it('sends the new place of a pin that was moved', async () => {
    const server = createFakeRemote()
    const a = await pinned('A')
    const b = await pinned('B')
    await pushPending(server.remote, device)

    await movePinnedNote([b.id, a.id], a.id, 0, Date.now() + 1000)
    await pushPending(server.remote, device)

    const ranks = [a.id, b.id].map((id) => server.pins.get(id)?.pin_rank ?? 0)
    expect(ranks[0]).toBeGreaterThan(ranks[1] ?? 0)
  })

  it('follows the server when it has a more recent change of the pin', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    const pin = await db.pins.get(note.id)
    server.writePin({
      id: note.id,
      pin_rank: 42,
      updated_at: (pin?.updatedAt ?? 0) + 5000,
      deleted_at: null,
      device_id: 'device-2',
      device_name: 'Android',
    })

    await pushPending(server.remote, device)

    expect((await db.pins.get(note.id))?.rank).toBe(42)
    expect(server.pins.get(note.id)?.pin_rank).toBe(42)
  })

  it('does not follow the server if the pin changed here while it was being sent', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    const pin = await db.pins.get(note.id)
    server.writePin({
      id: note.id,
      pin_rank: 42,
      updated_at: (pin?.updatedAt ?? 0) + 5000,
      deleted_at: null,
      device_id: 'device-2',
      device_name: 'Android',
    })
    const originalPush = server.remote.pushPin
    server.remote.pushPin = async (row) => {
      const answer = await originalPush(row)
      await unpinNote(note.id, Date.now() + 9000)
      return answer
    }

    await pushPending(server.remote, device)

    expect((await db.pins.get(note.id))?.deletedAt).not.toBeNull()
    expect((await listPending()).map((change) => change.kind)).toEqual(['pin'])
  })

  it('keeps the pins on the list, and sends the notes, when the server has no pins yet', async () => {
    const server = createFakeRemote()
    server.state.withoutPins = true
    const note = await pinned('A')

    const summary = await pushPending(server.remote, device)

    expect(summary.stopped).toBeNull()
    expect(server.notes.has(note.id)).toBe(true)
    expect((await listPending()).map((change) => change.kind)).toEqual(['pin'])
    expect((await db.pins.get(note.id))?.deletedAt).toBeNull()
  })

  it('stops and keeps the pins on the list when there is no connection', async () => {
    const server = createFakeRemote()
    await pinned('A')
    server.state.failWith = new RemoteError('offline', 'lost')
    expect((await pushPending(server.remote, device)).stopped).toBe('offline')
    expect(await listPending()).toHaveLength(2)
  })

  it('drops the pin of a note that is not here any more', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    await db.notes.delete(note.id)
    await db.pending.delete(['note', note.id])

    await pushPending(server.remote, device)

    expect(server.pins.has(note.id)).toBe(false)
    expect(await listPending()).toEqual([])
  })

  it('removes the pin of a note deleted for good, and sends nothing about it', async () => {
    const server = createFakeRemote()
    const note = await pinned('A')
    await deleteNote(note.id)
    await purgeNote(note.id)

    expect(await db.pins.get(note.id)).toBeUndefined()
    await pushPending(server.remote, device)
    expect(server.pins.has(note.id)).toBe(false)
  })
})
