import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote, editNote } from '../notes/operations'
import { listPending } from './pending'
import { pushPending } from './push'
import { RemoteError } from './remote'
import { toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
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
    expect(await listPending()).toHaveLength(1)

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
