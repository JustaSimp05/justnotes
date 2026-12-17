import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { linkAccount } from './link'
import { listPending } from './pending'
import { pushPending } from './push'
import { toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
})

describe('the first sync of a device that already has notes', () => {
  it('sends every note and folder to the account, the trash included', async () => {
    const server = createFakeRemote()
    const live = await addNote({ title: 'Live' })
    const gone = await addNote({ title: 'Gone' })
    await deleteNote(gone.id)
    const folder = await addFolder({ name: 'F' })
    await db.pending.clear()

    await linkAccount('ana@example.com')
    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 3, conflicts: 0, stopped: null })
    expect(server.notes.get(live.id)?.title).toBe('Live')
    expect(server.notes.get(gone.id)?.deleted_at).not.toBeNull()
    expect(server.folders.get(folder.id)?.name).toBe('F')
    expect(await listPending()).toEqual([])
    expect(await db.notes.count()).toBe(2)
  })

  it('does not overwrite a note that the account already had with other content', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Local version' })
    const other = await addNote({ title: 'Only here' })
    server.writeNote({
      ...toNoteRow(note, { id: 'device-2', name: 'Android' }),
      title: 'Version of the account',
    })

    await linkAccount('ana@example.com')
    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 1, stopped: null })
    expect(server.notes.get(note.id)?.title).toBe('Version of the account')
    expect(server.notes.get(other.id)?.title).toBe('Only here')
    expect((await db.notes.get(note.id))?.title).toBe('Local version')
    expect(await listPending()).toEqual([expect.objectContaining({ id: note.id, held: true })])
  })

  it('survives a connection that drops in the middle and finishes later', async () => {
    const server = createFakeRemote()
    for (let i = 0; i < 5; i += 1) await addNote({ title: `Note ${i}` })
    await linkAccount('ana@example.com')
    server.state.failOnCall = 3

    const first = await pushPending(server.remote, device)
    expect(first).toEqual({ saved: 2, conflicts: 0, stopped: 'offline' })

    const second = await pushPending(server.remote, device)
    expect(second).toEqual({ saved: 3, conflicts: 0, stopped: null })
    expect(server.notes.size).toBe(5)
    expect(await listPending()).toEqual([])
  })
})
