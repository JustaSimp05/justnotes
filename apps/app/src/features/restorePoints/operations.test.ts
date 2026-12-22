import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder, deleteFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote, editNote, purgeNote } from '../notes/operations'
import {
  createRestorePoint,
  deleteRestorePoint,
  listRestorePoints,
  restoreFromPoint,
} from './operations'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.tags.clear()
  await db.images.clear()
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
  await db.restorePoints.clear()
  await db.pending.clear()
})

const none: ReadonlySet<string> = new Set()
const copyTitle = (title: string) => `${title} (copy)`

describe('making restore points', () => {
  it('saves what is on the device, with how much there was', async () => {
    await addNote({ title: 'A', content: 'text' })
    const point = await createRestorePoint('automatic', none, { now: 100, id: 'p1', keep: 7 })
    expect(point?.counts.notes).toBe(1)
    const [stored] = await listRestorePoints()
    expect(stored).toMatchObject({ id: 'p1', createdAt: 100, reason: 'automatic' })
    expect(stored?.data.notes[0]?.title).toBe('A')
  })

  it('makes no automatic point when there is nothing, or nothing changed since the last one', async () => {
    expect(await createRestorePoint('automatic', none, { now: 1, keep: 7 })).toBeNull()
    await addNote({ title: 'A' })
    expect(await createRestorePoint('automatic', none, { now: 2, keep: 7 })).not.toBeNull()
    expect(await createRestorePoint('automatic', none, { now: 3, keep: 7 })).toBeNull()
    await addNote({ title: 'B' })
    expect(await createRestorePoint('automatic', none, { now: 4, keep: 7 })).not.toBeNull()
    expect(await db.restorePoints.count()).toBe(2)
  })

  it('always makes a safety point, even if nothing changed', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: 1, keep: 7 })
    expect(await createRestorePoint('before-import', none, { now: 2, keep: 7 })).not.toBeNull()
  })

  it('leaves out what is in a locked folder', async () => {
    const locked = await addFolder({ name: 'Secret' })
    await addNote({ title: 'Hidden', folderId: locked.id })
    await addNote({ title: 'Open' })
    const point = await createRestorePoint('automatic', new Set([locked.id]), { keep: 7 })
    expect(point?.data.notes.map((note) => note.title)).toEqual(['Open'])
    expect(point?.data.folders).toEqual([])
  })

  it('forgets the oldest automatic points beyond how many to keep', async () => {
    for (let n = 1; n <= 4; n += 1) {
      await addNote({ title: `N${n}` })
      await createRestorePoint('automatic', none, { now: n * 10, id: `p${n}`, keep: 2 })
    }
    expect((await listRestorePoints()).map((point) => point.id)).toEqual(['p4', 'p3'])
  })

  it('deletes one point and only that one', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: 1, id: 'p1', keep: 7 })
    await createRestorePoint('before-import', none, { now: 2, id: 'p2', keep: 7 })
    await deleteRestorePoint('p1')
    expect((await listRestorePoints()).map((point) => point.id)).toEqual(['p2'])
  })
})

describe('restoring a point', () => {
  const options = { keep: 7, copyTitle, now: 5000 }

  it('does nothing for a point that does not exist', async () => {
    expect(await restoreFromPoint('nope', none, options)).toBeNull()
  })

  it('takes a deleted note out of the trash, with its pictures', async () => {
    const kept = await addNote({ title: 'Kept' })
    await db.images.put({
      id: 'img',
      noteId: kept.id,
      mimeType: 'image/png',
      width: 1,
      height: 1,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
      blob: new Blob(['x']),
    })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await deleteNote(kept.id, 200)
    expect((await db.images.get('img'))?.deletedAt).not.toBeNull()

    const result = await restoreFromPoint('p', none, options)
    expect(result?.summary.notesBack).toBe(1)
    expect((await db.notes.get(kept.id))?.deletedAt).toBeNull()
    expect((await db.images.get('img'))?.deletedAt).toBeNull()
  })

  it('brings back a note that was deleted for good, as a new note', async () => {
    const gone = await addNote({ title: 'Gone', content: 'words' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await deleteNote(gone.id, 200)
    await purgeNote(gone.id, 300)
    expect(await db.notes.get(gone.id)).toBeUndefined()

    await restoreFromPoint('p', none, options)
    const notes = await db.notes.toArray()
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ title: 'Gone', content: 'words', deletedAt: null })
    expect(notes[0]?.id).not.toBe(gone.id)
  })

  it('keeps the text a note has now and adds the old version next to it', async () => {
    const note = await addNote({ title: 'Plan', content: 'old' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await editNote(note.id, { content: 'new' }, 200)

    const result = await restoreFromPoint('p', none, options)
    expect(result?.summary.notesCopied).toBe(1)
    expect((await db.notes.get(note.id))?.content).toBe('new')
    const copy = (await db.notes.toArray()).find((item) => item.id !== note.id)
    expect(copy).toMatchObject({ title: 'Plan (copy)', content: 'old' })
  })

  it('brings back a folder that was deleted', async () => {
    const folder = await addFolder({ name: 'Work' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await deleteFolder(folder.id, 200)
    await restoreFromPoint('p', none, options)
    expect((await db.folders.get(folder.id))?.deletedAt).toBeNull()
  })

  it('makes a safety point of the state before, so it can be undone too', async () => {
    const note = await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await deleteNote(note.id, 200)
    const result = await restoreFromPoint('p', none, options)
    const safety = (await listRestorePoints()).find((point) => point.id === result?.safetyPointId)
    expect(safety?.reason).toBe('before-restore')
    expect(safety?.data.notes[0]?.deletedAt).toBe(200)
  })

  it('writes down what it brought back, so it is sent to the account', async () => {
    const note = await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await deleteNote(note.id, 200)
    await db.pending.clear()
    await restoreFromPoint('p', none, options)
    expect((await db.pending.toArray()).map((change) => `${change.kind}:${change.id}`)).toContain(
      `note:${note.id}`,
    )
  })

  it('does not change anything when everything is as it was', async () => {
    await addNote({ title: 'A' })
    await createRestorePoint('automatic', none, { now: 100, id: 'p', keep: 7 })
    await db.pending.clear()
    const result = await restoreFromPoint('p', none, options)
    expect(result?.summary).toEqual({
      notesBack: 0,
      notesCopied: 0,
      folders: 0,
      tags: 0,
      schedules: 0,
      subjects: 0,
    })
    expect(await db.notes.count()).toBe(1)
    expect(await db.pending.count()).toBe(0)
  })
})
