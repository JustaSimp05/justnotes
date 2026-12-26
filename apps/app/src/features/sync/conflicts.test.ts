import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { addFolder, updateFolderName } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote, editNote } from '../notes/operations'
import { getConflict, keepBoth, keepMine, keepTheirs, listConflicts } from './conflicts'
import { linkAccount } from './link'
import { listPending } from './pending'
import { pullChanges } from './pull'
import { pushPending } from './push'
import { toFolderRow, toNoteRow } from './rows'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
  await db.conflicts.clear()
})

// A note that both devices know, then edited on both sides without knowing about each other.
async function conflictedNote() {
  const server = createFakeRemote()
  const note = await addNote({ title: 'Original', content: 'base text' })
  await pushPending(server.remote, device)
  server.writeNote({
    ...toNoteRow(note, other),
    title: 'Theirs',
    content: 'their text',
    updated_at: note.updatedAt + 5000,
  })
  await editNote(note.id, { title: 'Mine', content: 'my text' }, note.updatedAt + 3000)
  return { server, note }
}

describe('when sending finds a conflict', () => {
  it('keeps the whole version of the server, with its date and device, next to the local one', async () => {
    const { server, note } = await conflictedNote()

    await pushPending(server.remote, device)

    const conflict = await getConflict('note', note.id)
    expect(conflict).toMatchObject({
      kind: 'note',
      id: note.id,
      remoteRevision: 2,
      remoteDevice: { id: 'device-2', name: 'Android' },
    })
    expect(conflict?.kind === 'note' && conflict.remote).toMatchObject({
      title: 'Theirs',
      content: 'their text',
    })
    expect((await db.notes.get(note.id))?.title).toBe('Mine')
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
    expect((await listPending())[0]).toMatchObject({ id: note.id, held: true })
  })

  it('keeps a conflict of a folder too', async () => {
    const server = createFakeRemote()
    const folder = await addFolder({ name: 'Original' })
    await pushPending(server.remote, device)
    server.writeFolder({ ...toFolderRow(folder, other), name: 'Theirs' })
    await updateFolderName(folder.id, 'Mine')

    await pushPending(server.remote, device)

    const conflict = await getConflict('folder', folder.id)
    expect(conflict?.kind === 'folder' && conflict.remote.name).toBe('Theirs')
    expect((await db.folders.get(folder.id))?.name).toBe('Mine')
  })

  it('gets the other version again for a change that was held before it was kept', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)
    await db.conflicts.clear()
    server.state.calls = 0

    const summary = await pushPending(server.remote, device)

    expect(summary.conflicts).toBe(1)
    expect(server.state.calls).toBe(1)
    expect(await getConflict('note', note.id)).toBeDefined()
    expect(server.notes.get(note.id)?.title).toBe('Theirs')
  })

  it('does not ask again for a conflict whose version is already kept', async () => {
    const { server } = await conflictedNote()
    await pushPending(server.remote, device)
    server.state.calls = 0
    await pushPending(server.remote, device)
    expect(server.state.calls).toBe(0)
  })
})

describe('when bringing changes finds a conflict', () => {
  it('keeps the version of the server and never touches the local one', async () => {
    const { server, note } = await conflictedNote()

    const summary = await pullChanges(server.remote)

    expect(summary.conflicts).toBe(1)
    const conflict = await getConflict('note', note.id)
    expect(conflict?.kind === 'note' && conflict.remote.title).toBe('Theirs')
    expect((await db.notes.get(note.id))?.title).toBe('Mine')
  })

  it('replaces the kept version when the server changes again', async () => {
    const { server, note } = await conflictedNote()
    await pullChanges(server.remote)
    server.writeNote({ ...toNoteRow(note, other), title: 'Theirs, again', updated_at: 99999 })

    await pullChanges(server.remote)

    const conflict = await getConflict('note', note.id)
    expect(conflict?.kind === 'note' && conflict.remote.title).toBe('Theirs, again')
    expect(conflict?.remoteRevision).toBe(3)
    expect(await listConflicts()).toHaveLength(1)
  })

  it('closes the conflict by itself when both sides end up the same', async () => {
    const { server, note } = await conflictedNote()
    await pullChanges(server.remote)
    const mine = await db.notes.get(note.id)
    if (!mine) throw new Error('missing')
    server.writeNote(toNoteRow(mine, other))

    await pullChanges(server.remote)

    expect(await listConflicts()).toEqual([])
    // Only the version of how the note was is left to send.
    expect((await listPending()).filter((change) => change.kind !== 'noteVersion')).toEqual([])
  })
})

describe('keepMine', () => {
  it('sends this version on top of the server one, and the conflict is gone', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)

    await keepMine('note', note.id)
    expect(await listConflicts()).toEqual([])
    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 1, conflicts: 0, stopped: null })
    expect(server.notes.get(note.id)).toMatchObject({
      title: 'Mine',
      content: 'my text',
      revision: 3,
    })
    expect((await db.notes.get(note.id))?.title).toBe('Mine')
    expect(await listPending()).toEqual([])
  })

  it('does nothing when there is no conflict', async () => {
    const note = await addNote({ title: 'Plain' })
    await keepMine('note', note.id)
    expect(await listPending()).toHaveLength(1)
  })
})

describe('keepTheirs', () => {
  it('replaces this version with the one of the server and sends nothing back', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)

    await keepTheirs('note', note.id)
    server.state.calls = 0
    const summary = await pushPending(server.remote, device)

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Theirs', content: 'their text' })
    expect(summary).toEqual({ saved: 0, conflicts: 0, stopped: null })
    expect(server.state.calls).toBe(0)
    expect(await listConflicts()).toEqual([])
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['note', note.id])).toMatchObject({ revision: 2 })
  })

  it('lets later edits go up normally', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)
    await keepTheirs('note', note.id)
    await editNote(note.id, { title: 'After' })

    expect(await pushPending(server.remote, device)).toEqual({
      saved: 1,
      conflicts: 0,
      stopped: null,
    })
    expect(server.notes.get(note.id)?.title).toBe('After')
  })

  it('brings back a note that was deleted here and edited there', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Alive' })
    await pushPending(server.remote, device)
    server.writeNote({ ...toNoteRow(note, other), title: 'Edited there', updated_at: 9000 })
    await deleteNote(note.id)
    await pushPending(server.remote, device)
    expect((await db.notes.get(note.id))?.deletedAt).not.toBeNull()

    await keepTheirs('note', note.id)

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Edited there', deletedAt: null })
  })

  it('works for folders', async () => {
    const server = createFakeRemote()
    const folder = await addFolder({ name: 'Original' })
    await pushPending(server.remote, device)
    server.writeFolder({ ...toFolderRow(folder, other), name: 'Theirs' })
    await updateFolderName(folder.id, 'Mine')
    await pushPending(server.remote, device)

    await keepTheirs('folder', folder.id)

    expect((await db.folders.get(folder.id))?.name).toBe('Theirs')
    expect(await listConflicts()).toEqual([])
  })
})

describe('keepBoth', () => {
  it('turns the other version into a note of its own and keeps this one', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)

    const copy = await keepBoth(note.id, 'Theirs (copy)', 50000)

    expect(copy).toMatchObject({ title: 'Theirs (copy)', content: 'their text', deletedAt: null })
    expect(copy?.id).not.toBe(note.id)
    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Mine', content: 'my text' })
    expect(await listConflicts()).toEqual([])

    const summary = await pushPending(server.remote, device)
    expect(summary).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.notes.get(note.id)?.title).toBe('Mine')
    expect(server.notes.get(copy?.id ?? '')?.title).toBe('Theirs (copy)')
  })

  it('does nothing without a conflict', async () => {
    const note = await addNote({ title: 'Plain' })
    expect(await keepBoth(note.id, 'copy')).toBeUndefined()
    expect(await db.notes.count()).toBe(1)
  })
})

describe('the tags of a note in conflict', () => {
  it('keeps the tags of the other version too, and takes them when it is chosen', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Original' })
    await db.notes.update(note.id, { tagIds: ['t1'] })
    await pushPending(server.remote, device)
    server.writeNote({
      ...toNoteRow(note, other),
      tag_ids: ['t2'],
      title: 'Theirs',
      updated_at: note.updatedAt + 5000,
    })
    await editNote(note.id, { title: 'Mine', content: 'x' }, note.updatedAt + 3000)
    await pushPending(server.remote, device)

    expect((await getConflict('note', note.id))?.remote).toMatchObject({ tagIds: ['t2'] })
    await keepTheirs('note', note.id)
    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Theirs', tagIds: ['t2'] })
  })

  it('keeps the tags of this device when the server does not know about tags', async () => {
    const server = createFakeRemote()
    server.state.withoutTags = true
    const note = await addNote({ title: 'Original' })
    await db.notes.update(note.id, { tagIds: ['t1'] })
    await pushPending(server.remote, device)
    server.writeNote({
      ...toNoteRow(note, other),
      title: 'Theirs',
      updated_at: note.updatedAt + 5000,
    })
    await editNote(note.id, { title: 'Mine', content: 'x' }, note.updatedAt + 3000)
    await pushPending(server.remote, device)

    await keepTheirs('note', note.id)

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'Theirs', tagIds: ['t1'] })
  })

  it('gives the copy made by "keep both" the tags of the other version', async () => {
    const server = createFakeRemote()
    const note = await addNote({ title: 'Original' })
    await pushPending(server.remote, device)
    server.writeNote({
      ...toNoteRow(note, other),
      tag_ids: ['t2'],
      title: 'Theirs',
      updated_at: note.updatedAt + 5000,
    })
    await editNote(note.id, { title: 'Mine', content: 'x' }, note.updatedAt + 3000)
    await pushPending(server.remote, device)

    const copy = await keepBoth(note.id, 'Theirs (copy)', 50000)

    expect(copy?.tagIds).toEqual(['t2'])
  })
})

describe('changing account', () => {
  it('forgets the versions kept for the other account', async () => {
    const { server, note } = await conflictedNote()
    await pushPending(server.remote, device)
    await linkAccount('ana@example.com')
    await linkAccount('luis@example.com')
    expect(await getConflict('note', note.id)).toBeUndefined()
  })
})
