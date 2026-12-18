import 'fake-indexeddb/auto'
import { strToU8, zipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { movePinnedNote, pinNote } from '../pins/operations'
import { listPins } from '../pins/storage'
import { addTagNamedToNote } from '../tags/operations'
import { exportBackup, importBackup } from './operations'
import { BackupError } from './types'
import { BACKUP_FILE, packBackup, unpackBackup } from './format'
import type { BackupData } from './types'

const NOW = 1_000_000

// The Blob of node survives the simulated database; the one of jsdom does not. The name of the
// module is in a variable so the app does not need the types of node just for this test.
const nodeBuffer = 'node:buffer'
const { Blob: NodeBlob } = (await import(/* @vite-ignore */ nodeBuffer)) as {
  Blob: new (parts: string[], options: { type: string }) => Blob
}

beforeEach(async () => {
  await Promise.all([
    db.notes.clear(),
    db.folders.clear(),
    db.tags.clear(),
    db.images.clear(),
    db.pins.clear(),
    db.pending.clear(),
    db.purges.clear(),
  ])
})

const note = (id: string, over: Partial<BackupData['notes'][number]> = {}) => ({
  id,
  title: id,
  content: `content of ${id}`,
  folderId: null,
  tagIds: [],
  createdAt: 1,
  updatedAt: 10,
  deletedAt: null,
  ...over,
})

const pack = (data: Partial<BackupData>) =>
  packBackup(
    { notes: [], folders: [], tags: [], images: [], pins: [], ...data },
    { now: NOW, appVersion: 'x' },
  )

async function addPicture(noteId: string, id: string, text = 'picture') {
  await db.images.put({
    id,
    noteId,
    blob: new NodeBlob([text], { type: 'image/png' }),
    mimeType: 'image/png',
    width: 1,
    height: 1,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  })
}

describe('exportBackup', () => {
  it('holds the notes, the trash, the folders, the tags and the pictures', async () => {
    const folder = await addFolder({ name: 'Work' })
    const live = await addNote({ title: 'Live', folderId: folder.id })
    const gone = await addNote({ title: 'Gone' })
    await db.notes.update(gone.id, { deletedAt: 5 })
    await addTagNamedToNote(live.id, 'idea')
    await addPicture(live.id, 'p1')

    const result = await exportBackup(new Set(), { now: NOW })
    expect(result.counts).toEqual({ notes: 2, folders: 1, tags: 1, images: 1 })
    expect(result.leftOut).toEqual({ folders: 0, notes: 0 })

    // And it reads back as the same thing.
    await Promise.all([db.notes.clear(), db.folders.clear(), db.tags.clear(), db.images.clear()])
    const imported = await importBackup(result.bytes, { now: NOW })
    expect(imported.summary.notes.added).toBe(2)
    expect(await db.notes.count()).toBe(2)
    expect((await db.notes.get(gone.id))?.deletedAt).toBe(5)
    expect((await db.notes.get(live.id))?.folderId).toBe(folder.id)
    expect((await db.notes.get(live.id))?.tagIds).toHaveLength(1)
    const picture = await db.images.get('p1')
    expect(picture?.mimeType).toBe('image/png')
    expect(picture?.noteId).toBe(live.id)
  })

  it('leaves out the notes of a locked folder, and what hangs from it, and says how many', async () => {
    const secret = await addFolder({ name: 'Secret' })
    const open = await addFolder({ name: 'Open' })
    const hidden = await addNote({ title: 'Diary', folderId: secret.id })
    await addNote({ title: 'Plan', folderId: open.id })
    await addNote({ title: 'Loose' })
    await addPicture(hidden.id, 'p-secret')

    const result = await exportBackup(new Set([secret.id]), { now: NOW })
    expect(result.counts).toMatchObject({ notes: 2, folders: 1, images: 0 })
    expect(result.leftOut).toEqual({ folders: 1, notes: 1 })
  })

  it('does not change anything on the device', async () => {
    await addNote({ title: 'A' })
    const before = JSON.stringify(await db.notes.toArray())
    const pending = await db.pending.count()
    await exportBackup(new Set())
    expect(JSON.stringify(await db.notes.toArray())).toBe(before)
    expect(await db.pending.count()).toBe(pending)
  })
})

describe('pinned notes in a backup', () => {
  it('exports the pins of the notes it holds, and leaves out those of a locked folder', async () => {
    const secret = await addFolder({ name: 'Secret' })
    const open = await addFolder({ name: 'Open' })
    const hidden = await addNote({ title: 'Diary', folderId: secret.id })
    const shown = await addNote({ title: 'Plan', folderId: open.id })
    await pinNote(hidden.id)
    await pinNote(shown.id)
    const result = await exportBackup(new Set([secret.id]), { now: NOW })
    const { data } = unpackBackup(result.bytes)
    expect(data.pins.map((pin) => pin.noteId)).toEqual([shown.id])
  })

  it('brings the pins back, with their order, on an empty device', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await pinNote(a.id)
    await pinNote(b.id)
    await movePinnedNote([b.id, a.id], a.id, 0)
    const before = await db.pins.toArray()
    const { bytes } = await exportBackup(new Set(), { now: NOW })
    await Promise.all([db.notes.clear(), db.pins.clear()])
    const result = await importBackup(bytes, { now: NOW })
    expect(result.summary.pins).toEqual({ added: 2, updated: 0, unchanged: 0, skipped: 0 })
    expect((await db.pins.toArray()).sort((x, y) => x.noteId.localeCompare(y.noteId))).toEqual(
      before.sort((x, y) => x.noteId.localeCompare(y.noteId)),
    )
    expect((await listPins()).map((pin) => pin.noteId)).toEqual([a.id, b.id])
  })

  it('keeps a pin of the device that is on, and takes a newer one from the backup', async () => {
    await db.notes.bulkPut([note('keep'), note('new'), note('off')])
    await db.pins.bulkPut([
      { noteId: 'keep', rank: 5, updatedAt: 50, deletedAt: null },
      { noteId: 'new', rank: 1, updatedAt: 10, deletedAt: null },
      { noteId: 'off', rank: 1, updatedAt: 10, deletedAt: 10 },
    ])
    const result = await importBackup(
      pack({
        notes: [note('keep'), note('new'), note('off')],
        pins: [
          // Older than the one here, and taken off: a backup never takes a pin off.
          { noteId: 'keep', rank: 9, updatedAt: 20, deletedAt: 20 },
          // Newer: it takes the place.
          { noteId: 'new', rank: 7, updatedAt: 30, deletedAt: null },
          // The device took it off before: a newer pin that is on brings it back.
          { noteId: 'off', rank: 3, updatedAt: 40, deletedAt: null },
        ],
      }),
      { now: NOW },
    )
    expect(result.summary.pins).toEqual({ added: 0, updated: 2, unchanged: 1, skipped: 0 })
    expect(await db.pins.get('keep')).toMatchObject({ rank: 5, deletedAt: null })
    expect(await db.pins.get('new')).toMatchObject({ rank: 7 })
    expect(await db.pins.get('off')).toMatchObject({ rank: 3, deletedAt: null })
  })

  it('leaves out the pin of a note that is nowhere or was deleted for good', async () => {
    await db.purges.put({ id: 'purged', deletedAt: 1, purgedAt: 2, imageIds: [] })
    const result = await importBackup(
      pack({
        notes: [note('here')],
        pins: [
          { noteId: 'here', rank: 1, updatedAt: 1, deletedAt: null },
          { noteId: 'nowhere', rank: 2, updatedAt: 1, deletedAt: null },
          { noteId: 'purged', rank: 3, updatedAt: 1, deletedAt: null },
        ],
      }),
      { now: NOW },
    )
    expect(result.summary.pins).toEqual({ added: 1, updated: 0, unchanged: 0, skipped: 2 })
    expect((await db.pins.toArray()).map((pin) => pin.noteId)).toEqual(['here'])
  })

  it('does not change the notes by importing their pins, and imports a backup without pins', async () => {
    const mine = await addNote({ title: 'Mine' })
    const before = await db.notes.get(mine.id)
    await importBackup(
      pack({ pins: [{ noteId: mine.id, rank: 1, updatedAt: 5, deletedAt: null }] }),
      { now: NOW },
    )
    expect(await db.notes.get(mine.id)).toEqual(before)
    expect(await db.pins.count()).toBe(1)
    const old = zipSync({
      [BACKUP_FILE]: strToU8(
        JSON.stringify({
          app: 'justnotes',
          formatVersion: 1,
          createdAt: 1,
          notes: [],
          folders: [],
          tags: [],
          images: [],
        }),
      ),
    })
    const result = await importBackup(old, { now: NOW })
    expect(result.summary.pins).toEqual({ added: 0, updated: 0, unchanged: 0, skipped: 0 })
    expect(await db.pins.count()).toBe(1)
  })
})

describe('importBackup never loses what is on the device', () => {
  it('adds what is missing and leaves everything else alone', async () => {
    const mine = await addNote({ title: 'Mine' })
    const before = await db.notes.get(mine.id)
    const result = await importBackup(pack({ notes: [note('other')] }), { now: NOW })
    expect(result.summary.notes).toEqual({ added: 1, updated: 0, unchanged: 0, skipped: 0 })
    expect(await db.notes.get(mine.id)).toEqual(before)
    expect(await db.notes.count()).toBe(2)
  })

  it('keeps the note of the device when it is newer or the same, and takes the backup when it is newer', async () => {
    await db.notes.bulkPut([
      note('newer-here', { title: 'here', updatedAt: 50 }),
      note('same', { title: 'here', updatedAt: 10 }),
      note('older-here', { title: 'here', updatedAt: 5 }),
    ])
    await importBackup(
      pack({
        notes: [
          note('newer-here', { title: 'backup', updatedAt: 20 }),
          note('same', { title: 'backup', updatedAt: 10 }),
          note('older-here', { title: 'backup', updatedAt: 20 }),
        ],
      }),
      { now: NOW },
    )
    expect((await db.notes.get('newer-here'))?.title).toBe('here')
    expect((await db.notes.get('same'))?.title).toBe('here')
    expect((await db.notes.get('older-here'))?.title).toBe('backup')
  })

  it('never sends a live note to the trash, and brings back a trashed one that is newer in the backup', async () => {
    await db.notes.bulkPut([
      note('live', { updatedAt: 5 }),
      note('trashed', { updatedAt: 5, deletedAt: 6 }),
    ])
    await importBackup(
      pack({
        notes: [
          note('live', { updatedAt: 99, deletedAt: 98 }),
          note('trashed', { updatedAt: 99, deletedAt: null }),
        ],
      }),
      { now: NOW },
    )
    expect((await db.notes.get('live'))?.deletedAt).toBeNull()
    expect((await db.notes.get('live'))?.updatedAt).toBe(5)
    expect((await db.notes.get('trashed'))?.deletedAt).toBeNull()
  })

  it('does not bring back a note that was deleted for good on this device', async () => {
    await db.purges.put({ id: 'gone', deletedAt: 1, purgedAt: 2, imageIds: [] })
    await addPicture('keeper', 'x').catch(() => {})
    const result = await importBackup(pack({ notes: [note('gone')] }), { now: NOW })
    expect(result.summary.notes.skipped).toBe(1)
    expect(await db.notes.get('gone')).toBeUndefined()
  })

  it('puts a note whose folder or tag is nowhere in "All notes" instead of losing it', async () => {
    await importBackup(pack({ notes: [note('a', { folderId: 'missing', tagIds: ['nope'] })] }), {
      now: NOW,
    })
    const stored = await db.notes.get('a')
    expect(stored?.folderId).toBeNull()
    expect(stored?.tagIds).toEqual([])
  })

  it('keeps the folder and tags of a note when they come in the same backup', async () => {
    await importBackup(
      pack({
        folders: [
          { id: 'f', name: 'F', parentId: null, createdAt: 1, updatedAt: 1, deletedAt: null },
        ],
        tags: [{ id: 't', name: 'T', createdAt: 1, updatedAt: 1, deletedAt: null }],
        notes: [note('a', { folderId: 'f', tagIds: ['t'] })],
      }),
      { now: NOW },
    )
    const stored = await db.notes.get('a')
    expect(stored?.folderId).toBe('f')
    expect(stored?.tagIds).toEqual(['t'])
  })

  it('does not make a loop of folders when two devices moved them into each other', async () => {
    const base = { name: 'x', createdAt: 1, deletedAt: null }
    await db.folders.bulkPut([
      { ...base, id: 'a', parentId: 'b', updatedAt: 5 },
      { ...base, id: 'b', parentId: null, updatedAt: 5 },
    ])
    await importBackup(pack({ folders: [{ ...base, id: 'b', parentId: 'a', updatedAt: 9 }] }), {
      now: NOW,
    })
    const [a, b] = await Promise.all([db.folders.get('a'), db.folders.get('b')])
    // Following the parents of either must end at the top.
    expect(a?.parentId === 'b' && b?.parentId === 'a').toBe(false)
  })

  it('skips the pictures of a note that is not anywhere, and keeps the others', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    const image = (id: string, noteId: string) => ({
      id,
      noteId,
      mimeType: 'image/png',
      width: 1,
      height: 1,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
      bytes,
    })
    const result = await importBackup(
      pack({ notes: [note('n')], images: [image('ok', 'n'), image('orphan', 'ghost')] }),
      { now: NOW },
    )
    expect(result.summary.images).toMatchObject({ added: 1, skipped: 1 })
    expect(await db.images.get('ok')).toBeDefined()
    expect(await db.images.get('orphan')).toBeUndefined()
  })

  it('puts what it imports on the list of changes to send, so it syncs', async () => {
    await importBackup(
      pack({
        notes: [note('a')],
        folders: [
          { id: 'f', name: 'F', parentId: null, createdAt: 1, updatedAt: 1, deletedAt: null },
        ],
        tags: [{ id: 't', name: 'T', createdAt: 1, updatedAt: 1, deletedAt: null }],
      }),
      { now: NOW },
    )
    const pending = (await db.pending.toArray()).map((change) => `${change.kind}:${change.id}`)
    expect(pending.sort()).toEqual(['folder:f', 'note:a', 'tag:t'])
  })

  it('changes nothing when the file cannot be trusted', async () => {
    await addNote({ title: 'Mine' })
    const before = JSON.stringify(await db.notes.toArray())
    await expect(importBackup(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(BackupError)
    expect(JSON.stringify(await db.notes.toArray())).toBe(before)
    expect(await db.pending.count()).toBe(1)
  })

  it('is safe to import the same backup twice', async () => {
    const bytes = pack({ notes: [note('a'), note('b')] })
    await importBackup(bytes, { now: NOW })
    const second = await importBackup(bytes, { now: NOW })
    expect(second.summary.notes).toEqual({ added: 0, updated: 0, unchanged: 2, skipped: 0 })
    expect(await db.notes.count()).toBe(2)
  })
})
