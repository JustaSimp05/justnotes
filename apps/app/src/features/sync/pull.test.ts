import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { db } from '../notes/db'
import { addImage } from '../images/operations'
import { addNote, deleteNote, editNote } from '../notes/operations'
import { linkAccount, NOTES_CURSOR_KEY, PURGES_CURSOR_KEY } from './link'
import { listPending } from './pending'
import { PULL_OVERLAP, PULL_PAGE_SIZE, pullChanges, pullGroupOfTable } from './pull'
import { pushPending } from './push'
import { RemoteError } from './remote'
import { toFolderRow, toNoteRow } from './rows'
import type { NoteUpload, PinUpload } from './rows'
import { pinNote } from '../pins/operations'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }

function noteRow(id: string, title: string): NoteUpload {
  return toNoteRow(
    {
      id,
      title,
      content: `content of ${title}`,
      folderId: null,
      tagIds: [],
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    },
    other,
  )
}

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.pins.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
})

describe('pullChanges looking back', () => {
  it('does not bring again the rows it already has', async () => {
    const server = createFakeRemote()
    for (let i = 0; i < 30; i += 1) server.writeNote(noteRow(`n${i}`, `Note ${i}`))
    await pullChanges(server.remote)
    expect(server.state.rowsPulled).toBe(30)

    server.state.rowsPulled = 0
    const summary = await pullChanges(server.remote)

    // The look back only asks for their ids and versions: no full row comes.
    expect(server.state.rowsPulled).toBe(0)
    expect(summary).toEqual({ applied: 0, conflicts: 0, stopped: null })
  })

  it('brings only the row that shows up late, not the ones next to it', async () => {
    const server = createFakeRemote()
    for (let i = 0; i < 5; i += 1) server.writeNote(noteRow(`n${i}`, `Note ${i}`))
    await pullChanges(server.remote)
    const cursor = Number((await db.syncState.get(NOTES_CURSOR_KEY))?.value)
    server.notes.set('late', {
      ...noteRow('late', 'Late'),
      user_id: 'user-1',
      revision: 1,
      change_seq: cursor - 1,
    })

    server.state.rowsPulled = 0
    const summary = await pullChanges(server.remote)

    expect(server.state.rowsPulled).toBe(1)
    expect(summary.applied).toBe(1)
    expect((await db.notes.get('late'))?.title).toBe('Late')
  })

  it('brings a row whose version is newer than the one this device has seen', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'Old title'))
    await pullChanges(server.remote)
    // The server has a newer version, but this device was told an older one by mistake.
    server.writeNote(
      toNoteRow(
        {
          id: 'n1',
          title: 'New title',
          content: 'x',
          folderId: null,
          tagIds: [],
          createdAt: 1000,
          updatedAt: 3000,
          deletedAt: null,
        },
        other,
      ),
    )
    await db.syncState.put({
      key: NOTES_CURSOR_KEY,
      value: String(server.notes.get('n1')!.change_seq + 5),
    })

    const summary = await pullChanges(server.remote)

    expect(summary.applied).toBe(1)
    expect((await db.notes.get('n1'))?.title).toBe('New title')
  })

  it('does not look back on the first round', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    server.state.calls = 0
    await pullChanges(server.remote, new Set(['notes']))
    // One request for the rows, none for an index.
    expect(server.state.calls).toBe(1)
  })
})

describe('pullChanges with only some parts', () => {
  it('asks only for the parts it is told to, and leaves the rest for another round', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A note'))
    server.writePin({
      id: 'n1',
      pin_rank: 1,
      updated_at: 3000,
      deleted_at: null,
      device_id: 'd',
      device_name: 'D',
    })

    const calls = server.state.calls
    await pullChanges(server.remote, new Set(['pins']))
    // One request for the pins, none for the notes.
    expect(server.state.calls - calls).toBe(1)
    expect(await db.notes.get('n1')).toBeUndefined()
    expect(await db.pins.get('n1')).toBeDefined()

    await pullChanges(server.remote, new Set(['notes']))
    expect(await db.notes.get('n1')).toBeDefined()
  })

  it('asks for everything without a list', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A note'))
    await pullChanges(server.remote)
    expect(await db.notes.get('n1')).toBeDefined()
  })

  it('knows which part each table of the server belongs to', () => {
    expect(pullGroupOfTable('notes')).toBe('notes')
    expect(pullGroupOfTable('schedule_subjects')).toBe('schedules')
    expect(pullGroupOfTable('schedules')).toBe('schedules')
    expect(pullGroupOfTable('purged_notes')).toBe('purges')
    expect(pullGroupOfTable('images')).toBe('images')
    expect(pullGroupOfTable('something_new')).toBeNull()
  })
})

describe('pullChanges', () => {
  it('saves what is new in the account and remembers its revision', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'From the account'))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 1, conflicts: 0, stopped: null })
    expect(await db.notes.get('n1')).toMatchObject({
      title: 'From the account',
      content: 'content of From the account',
    })
    expect(await db.serverRevisions.get(['note', 'n1'])).toMatchObject({ revision: 1 })
  })

  it('does not write it down as a change to send back', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    server.writeFolder(
      toFolderRow(
        { id: 'f1', name: 'F', parentId: null, createdAt: 1, updatedAt: 2, deletedAt: null },
        other,
      ),
    )
    await pullChanges(server.remote)
    expect(await listPending()).toEqual([])
    expect(await db.folders.get('f1')).toMatchObject({ name: 'F' })
  })

  it('updates a note that was changed in the account when nothing waits here', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Old' })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, other), title: 'New', updated_at: 5000 })

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 1, conflicts: 0, stopped: null })
    expect((await db.notes.get(note.id))?.title).toBe('New')
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 2 })
  })

  it('keeps the tags the note has here when the server does not know about tags', async () => {
    const server = createFakeRemote()
    server.state.withoutTags = true
    const note = await addNote({ title: 'Old' })
    await pushPending(server.remote, device)
    await db.notes.update(note.id, { tagIds: ['t1', 't2'] })
    await db.pending.clear()
    server.writeNote({ ...toNoteRow(note, other), title: 'New', updated_at: 5000 })

    await pullChanges(server.remote)

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'New', tagIds: ['t1', 't2'] })
  })

  it('takes the tags of a note that changed on the server', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Old' })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, other), tag_ids: ['t1', 't2'], updated_at: 5000 })

    await pullChanges(server.remote)

    expect((await db.notes.get(note.id))?.tagIds).toEqual(['t1', 't2'])
  })

  it('takes away the tags the server took away', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Old' })
    await db.notes.update(note.id, { tagIds: ['t1'] })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, other), tag_ids: [], updated_at: 5000 })

    await pullChanges(server.remote)

    expect((await db.notes.get(note.id))?.tagIds).toEqual([])
  })

  it('brings a note that is new here with no tags', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'From the account'))
    await pullChanges(server.remote)
    expect((await db.notes.get('n1'))?.tagIds).toEqual([])
  })

  it('brings a deleted note as deleted', async () => {
    const server = createFakeRemote()
    server.writeNote({ ...noteRow('n1', 'Gone'), deleted_at: 3000 })
    await pullChanges(server.remote)
    expect((await db.notes.get('n1'))?.deletedAt).toBe(3000)
  })

  it('ignores what this device itself sent', async () => {
    const server = createFakeRemote()
    await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 0, conflicts: 0, stopped: null })
    expect(await listPending()).toEqual([])
  })
})

describe('changes on both sides', () => {
  it('keeps the unsent changes of this device and holds the change, never overwriting', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, other), title: 'Theirs', updated_at: 5000 })
    await editNote(note.id, { title: 'Mine, edited' })

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 0, conflicts: 1, stopped: null })
    expect((await db.notes.get(note.id))?.title).toBe('Mine, edited')
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
    const waiting = (await listPending()).filter((change) => change.kind !== 'noteVersion')
    expect(waiting).toEqual([expect.objectContaining({ id: note.id, held: true })])
    // The revision is not moved on, so the conflict can still be told apart later.
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 1 })
  })

  it('is not a conflict when both sides ended up with the same content', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Same' })
    server.writeNote(toNoteRow(note, other))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 0, conflicts: 0, stopped: null })
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 1 })
  })

  it('holds a note that was just linked and exists in the account with other content', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Local' })
    server.writeNote({ ...toNoteRow(note, other), title: 'Remote' })
    await linkAccount('ana@example.com')

    const summary = await pullChanges(server.remote)

    expect(summary.conflicts).toBe(1)
    expect((await db.notes.get(note.id))?.title).toBe('Local')
  })
})

describe('where it got to', () => {
  it('saves the place it reached and does not apply the same change twice', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    await pullChanges(server.remote)
    expect(Number((await db.syncState.get(NOTES_CURSOR_KEY))?.value)).toBeGreaterThan(0)

    const again = await pullChanges(server.remote)
    expect(again).toEqual({ applied: 0, conflicts: 0, stopped: null })
  })

  it('looks a little back, so a change that became visible late is not missed', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    server.writeNote(noteRow('n2', 'B'))
    await pullChanges(server.remote)
    const cursor = Number((await db.syncState.get(NOTES_CURSOR_KEY))?.value)

    // A change with a place in the order before the one reached, that only shows up now.
    server.notes.set('late', {
      ...noteRow('late', 'Late'),
      user_id: 'user-1',
      revision: 1,
      change_seq: cursor - 1,
    })
    expect(PULL_OVERLAP).toBeGreaterThan(1)

    const summary = await pullChanges(server.remote)
    expect(summary.applied).toBe(1)
    expect((await db.notes.get('late'))?.title).toBe('Late')
  })

  it('goes through many pages', async () => {
    const server = createFakeRemote()
    const total = PULL_PAGE_SIZE * 2 + 50
    for (let i = 0; i < total; i += 1) server.writeNote(noteRow(`n${i}`, `Note ${i}`))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: total, conflicts: 0, stopped: null })
    expect(await db.notes.count()).toBe(total)
  })

  it('goes through a lot of changes even when each page repeats the overlap', async () => {
    const server = createFakeRemote()
    const total = PULL_PAGE_SIZE + 10
    for (let i = 0; i < total; i += 1) server.writeNote(noteRow(`n${i}`, `Note ${i}`))
    await pullChanges(server.remote)
    server.state.calls = 0
    // A second round must end, not repeat the same page for ever: about one request per table.
    const summary = await pullChanges(server.remote)
    expect(summary.applied).toBe(0)
    expect(server.state.calls).toBeLessThan(12)
  })

  it('keeps what was applied and goes on from there when the connection drops', async () => {
    const server = createFakeRemote()
    const total = PULL_PAGE_SIZE * 2 + 5
    for (let i = 0; i < total; i += 1) server.writeNote(noteRow(`n${i}`, `Note ${i}`))
    // Calls: tags (1), folders (2), first page of notes (3), second page of notes (4) fails.
    server.state.failOnCall = 4

    const first = await pullChanges(server.remote)
    expect(first.stopped).toBe('offline')
    expect(first.applied).toBe(PULL_PAGE_SIZE)
    expect(await db.notes.count()).toBe(PULL_PAGE_SIZE)

    const second = await pullChanges(server.remote)
    expect(second).toEqual({ applied: total - PULL_PAGE_SIZE, conflicts: 0, stopped: null })
    expect(await db.notes.count()).toBe(total)
  })
})

describe('when it cannot reach the account', () => {
  it('changes nothing and says why', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    server.state.failWith = new RemoteError('auth', 'expired')

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 0, conflicts: 0, stopped: 'auth' })
    expect((await db.notes.get(note.id))?.title).toBe('Mine')
    expect(await db.notes.count()).toBe(1)
  })

  it('says offline, and treats a strange answer as an error', async () => {
    const server = createFakeRemote()
    server.state.failWith = new RemoteError('offline', 'no internet')
    expect((await pullChanges(server.remote)).stopped).toBe('offline')
    server.state.failWith = new RemoteError('server', 'weird')
    expect((await pullChanges(server.remote)).stopped).toBe('error')
  })
})

describe('pullChanges with notes deleted for good on another device', () => {
  const standIn = { size: 5, type: 'image/png' } as unknown as Blob

  // The note is in the trash here and on the server, as it is after a normal sync.
  async function trashedEverywhere(id: string) {
    const server = createFakeRemote()
    server.writeNote({ ...noteRow(id, 'Old'), deleted_at: 3000, updated_at: 3000 })
    await pullChanges(server.remote)
    expect((await db.notes.get(id))?.deletedAt).toBe(3000)
    return server
  }

  it('drops the note of the trash and its pictures', async () => {
    const server = await trashedEverywhere('n1')
    const image = await addImage({ noteId: 'n1', blob: standIn, width: 1, height: 1 })
    await db.pending.clear()
    await server.remote.purgeNote('n1', 3000, 4000, other)

    const summary = await pullChanges(server.remote)

    expect(summary).toMatchObject({ applied: 1, stopped: null })
    expect(await db.notes.get('n1')).toBeUndefined()
    expect(await db.images.get(image.id)).toBeUndefined()
    expect(await listPending()).toEqual([])
  })

  it('does not touch the other notes', async () => {
    const server = await trashedEverywhere('n1')
    server.writeNote(noteRow('n2', 'Keep'))
    await pullChanges(server.remote)
    await server.remote.purgeNote('n1', 3000, 4000, other)
    await pullChanges(server.remote)
    expect((await db.notes.get('n2'))?.title).toBe('Keep')
  })

  it('never deletes a note that is alive here', async () => {
    const server = await trashedEverywhere('n1')
    // It was brought back from the trash here, and the change was sent.
    await db.notes.update('n1', { deletedAt: null, updatedAt: 5000 })
    await server.remote.purgeNote('n1', 3000, 4000, other)
    const summary = await pullChanges(server.remote)
    expect(summary.applied).toBe(0)
    expect((await db.notes.get('n1'))?.deletedAt).toBeNull()
  })

  it('never deletes a note of the trash that has changes waiting to be sent', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Mine' })
    await deleteNote(note.id)
    await server.remote.purgeNote(note.id, 1, 2, other)
    const summary = await pullChanges(server.remote)
    expect(summary.applied).toBe(0)
    expect(await db.notes.get(note.id)).toBeDefined()
    expect(await listPending()).toHaveLength(1)
  })

  it('ignores a note that was never on this device', async () => {
    const server = createFakeRemote()
    await server.remote.purgeNote('stranger', 1, 2, other)
    const summary = await pullChanges(server.remote)
    expect(summary).toMatchObject({ applied: 0, stopped: null })
    expect((await db.syncState.get(PURGES_CURSOR_KEY))?.value).toBe('1')
  })

  it('does it once: the same mark seen again changes nothing', async () => {
    const server = await trashedEverywhere('n1')
    await server.remote.purgeNote('n1', 3000, 4000, other)
    await pullChanges(server.remote)
    expect((await pullChanges(server.remote)).applied).toBe(0)
  })

  it('remembers where it got to when the connection fails', async () => {
    const server = await trashedEverywhere('n1')
    await server.remote.purgeNote('n1', 3000, 4000, other)
    server.state.failWith = new RemoteError('offline', 'down')
    expect((await pullChanges(server.remote)).stopped).toBe('offline')
    expect(await db.notes.get('n1')).toBeDefined()
    server.state.failWith = null
    await pullChanges(server.remote)
    expect(await db.notes.get('n1')).toBeUndefined()
  })
})

describe('tags that come from the account', () => {
  const tagRow = (id: string, name: string, updatedAt: number) => ({
    id,
    name,
    color: null,
    created_at: 1000,
    updated_at: updatedAt,
    deleted_at: null,
    device_id: other.id,
    device_name: other.name,
  })

  it('saves a new tag and remembers its revision, without sending it back', async () => {
    const server = createFakeRemote()
    server.writeTag(tagRow('t1', 'Travel', 2000))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 1, conflicts: 0, stopped: null })
    expect(await db.tags.get('t1')).toMatchObject({ name: 'Travel', deletedAt: null })
    expect(await db.serverRevisions.get(['tag', 't1'])).toMatchObject({ revision: 1 })
    expect(await listPending()).toEqual([])
  })

  it('brings the new name and color of a tag', async () => {
    const server = createFakeRemote()
    server.writeTag(tagRow('t1', 'Travel', 2000))
    await pullChanges(server.remote)
    server.writeTag({ ...tagRow('t1', 'Trips', 3000), color: '#22c55e' })

    await pullChanges(server.remote)

    expect(await db.tags.get('t1')).toMatchObject({ name: 'Trips', color: '#22c55e' })
  })

  it('brings a deleted tag as deleted', async () => {
    const server = createFakeRemote()
    server.writeTag({ ...tagRow('t1', 'Travel', 2000), deleted_at: 2000 })
    await pullChanges(server.remote)
    expect((await db.tags.get('t1'))?.deletedAt).toBe(2000)
  })

  it('keeps a tag of this device that is more recent and waits to be sent', async () => {
    const server = createFakeRemote()
    server.writeTag(tagRow('t1', 'Travel', 2000))
    await pullChanges(server.remote)
    await db.tags.update('t1', { name: 'Mine', updatedAt: 9000 })
    await db.pending.put({ kind: 'tag', id: 't1', version: 1, queuedAt: 1 })
    server.writeTag(tagRow('t1', 'Theirs', 5000))

    await pullChanges(server.remote)

    expect((await db.tags.get('t1'))?.name).toBe('Mine')
    expect(await db.pending.get(['tag', 't1'])).toBeDefined()
  })

  it('follows the server when its tag is more recent than the one waiting here', async () => {
    const server = createFakeRemote()
    server.writeTag(tagRow('t1', 'Travel', 2000))
    await pullChanges(server.remote)
    await db.tags.update('t1', { name: 'Mine', updatedAt: 3000 })
    await db.pending.put({ kind: 'tag', id: 't1', version: 1, queuedAt: 1 })
    server.writeTag(tagRow('t1', 'Theirs', 5000))

    await pullChanges(server.remote)

    expect((await db.tags.get('t1'))?.name).toBe('Theirs')
    expect(await db.pending.get(['tag', 't1'])).toBeUndefined()
  })

  it('does not stop the notes when the server has no tags yet', async () => {
    const server = createFakeRemote()
    server.state.withoutTags = true
    server.writeNote(noteRow('n1', 'From the account'))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 1, conflicts: 0, stopped: null })
    expect(await db.notes.get('n1')).toBeDefined()
  })

  it('stops, like for anything else, when the connection fails', async () => {
    const server = createFakeRemote()
    server.state.failWith = new RemoteError('offline', 'lost')
    expect((await pullChanges(server.remote)).stopped).toBe('offline')
  })
})

describe('pullChanges: pins', () => {
  const pinRow = (id: string, rank: number, updatedAt: number): PinUpload => ({
    id,
    pin_rank: rank,
    updated_at: updatedAt,
    deleted_at: null,
    device_id: other.id,
    device_name: other.name,
  })

  it('saves a new pin and remembers its revision, without sending it back', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    server.writePin(pinRow('n1', 3.5, 2000))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 2, conflicts: 0, stopped: null })
    expect(await db.pins.get('n1')).toEqual({
      noteId: 'n1',
      rank: 3.5,
      updatedAt: 2000,
      deletedAt: null,
    })
    expect(await db.serverRevisions.get(['pin', 'n1'])).toMatchObject({ revision: 1 })
    expect(await listPending()).toEqual([])
  })

  it('does not change the note it belongs to', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    await pullChanges(server.remote)
    const before = await db.notes.get('n1')

    server.writePin(pinRow('n1', 1, 3000))
    await pullChanges(server.remote)

    expect(await db.notes.get('n1')).toEqual(before)
  })

  it('brings the new place of a pin and a pin that was taken off', async () => {
    const server = createFakeRemote()
    server.writeNote(noteRow('n1', 'A'))
    server.writePin(pinRow('n1', 1, 2000))
    await pullChanges(server.remote)

    server.writePin(pinRow('n1', -4.25, 3000))
    await pullChanges(server.remote)
    expect((await db.pins.get('n1'))?.rank).toBe(-4.25)

    server.writePin({ ...pinRow('n1', -4.25, 4000), deleted_at: 4000 })
    await pullChanges(server.remote)
    expect((await db.pins.get('n1'))?.deletedAt).toBe(4000)
  })

  it('keeps a pin of this device that is more recent and waits to be sent', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pinNote(note.id, 9000)
    server.writePin(pinRow(note.id, 77, 5000))

    await pullChanges(server.remote)

    expect((await db.pins.get(note.id))?.rank).not.toBe(77)
    expect(await db.pending.get(['pin', note.id])).toBeDefined()
  })

  it('follows the server when its pin is more recent than the one waiting here', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'A' })
    await pinNote(note.id, 3000)
    server.writePin(pinRow(note.id, 77, 5000))

    await pullChanges(server.remote)

    expect((await db.pins.get(note.id))?.rank).toBe(77)
    expect(await db.pending.get(['pin', note.id])).toBeUndefined()
  })

  it('does not stop the notes when the server has no pins yet', async () => {
    const server = createFakeRemote()
    server.state.withoutPins = true
    server.writeNote(noteRow('n1', 'A'))

    const summary = await pullChanges(server.remote)

    expect(summary.stopped).toBeNull()
    expect(await db.notes.get('n1')).toBeDefined()
  })

  it('ignores a pin with a row that is not valid', async () => {
    const server = createFakeRemote()
    server.writePin({ ...pinRow('n1', 1, 2000), pin_rank: 'x' as unknown as number })

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 0, conflicts: 0, stopped: null })
    expect(await db.pins.count()).toBe(0)
  })
})
