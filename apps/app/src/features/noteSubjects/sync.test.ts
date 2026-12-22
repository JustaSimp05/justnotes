import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { listPending } from '../sync/pending'
import { pullChanges } from '../sync/pull'
import { pushPending } from '../sync/push'
import { removeNoteSubject, setNoteSubject } from './operations'
import { listNoteSubjects } from './storage'

const device = { id: 'device-1', name: 'PC' }

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.scheduleSubjects.put({
    id: 'math',
    scheduleId: 's',
    name: 'Math',
    days: [1],
    kind: null,
    modality: null,
    startMinutes: null,
    endMinutes: null,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  })
})

// What another device sees: an empty one that asks the server for everything.
async function onAnotherDevice(server: ReturnType<typeof createFakeRemote>) {
  await Promise.all([db.noteSubjects, db.serverRevisions, db.syncState].map((t) => t.clear()))
  await pullChanges(server.remote)
  return listNoteSubjects()
}

describe('syncing the subject of a note', () => {
  it('reaches another device, and so does taking it off', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Limits' })
    await setNoteSubject(note.id, 'math', 10)
    await pushPending(server.remote, device)
    expect(await onAnotherDevice(server)).toMatchObject([{ noteId: note.id, subjectId: 'math' }])

    await removeNoteSubject(note.id, 20)
    await pushPending(server.remote, device)
    expect(await onAnotherDevice(server)).toEqual([])
    expect((await db.noteSubjects.get(note.id))?.deletedAt).toBe(20)
  })

  it('waits, without stopping the rest, while the server has no table for it', async () => {
    const server = createFakeRemote()
    server.state.withoutNoteSubjects = true
    const note = await addNote({ title: 'Limits' })
    await setNoteSubject(note.id, 'math')

    const pushed = await pushPending(server.remote, device)
    const pulled = await pullChanges(server.remote)

    expect(pushed.stopped).toBeNull()
    expect(pulled.stopped).toBeNull()
    expect(server.notes.has(note.id)).toBe(true)
    expect((await listPending()).map((change) => change.kind)).toEqual(['noteSubject'])
  })
})
