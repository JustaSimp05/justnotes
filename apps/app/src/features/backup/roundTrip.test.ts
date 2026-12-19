import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import { toBase64 } from './files'
import { exportBackup, importBackup } from './operations'
import type { MakeBlob } from './storage'

// The Blob of node survives the simulated database; the one of jsdom does not. The name of the
// module is in a variable so the app does not need the types of node just for this test.
const nodeBuffer = 'node:buffer'
const { Blob: NodeBlob } = (await import(/* @vite-ignore */ nodeBuffer)) as {
  Blob: new (parts: Uint8Array[], options: { type: string }) => Blob
}

const NOW = 5_000_000
const makeBlob: MakeBlob = (bytes, type) => new NodeBlob([bytes], { type })
const importWith = (bytes: Uint8Array) => importBackup(bytes, { now: NOW, makeBlob })

async function clear() {
  await Promise.all([
    db.notes.clear(),
    db.folders.clear(),
    db.tags.clear(),
    db.images.clear(),
    db.pins.clear(),
    db.schedules.clear(),
    db.scheduleSubjects.clear(),
    db.pending.clear(),
    db.purges.clear(),
  ])
}

beforeEach(clear)

// A library like a real one: folders inside folders, a note with text in every language and
// symbols, formulas, notes in the trash, tags in many notes, and pictures of every size.
function library() {
  const folders: Folder[] = [
    {
      id: 'f-work',
      name: 'Trabajo 💼',
      parentId: null,
      color: 'blue',
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    },
    {
      id: 'f-sub',
      name: 'Proyectos',
      parentId: 'f-work',
      createdAt: 3,
      updatedAt: 4,
      deletedAt: null,
    },
    {
      id: 'f-old',
      name: 'Viejo',
      parentId: null,
      color: 'gray',
      createdAt: 5,
      updatedAt: 6,
      deletedAt: 9,
    },
  ]
  const tags: Tag[] = [
    { id: 't-1', name: 'idea', color: '#ff0000', createdAt: 1, updatedAt: 1, deletedAt: null },
    { id: 't-2', name: 'urgente', createdAt: 2, updatedAt: 2, deletedAt: null },
    { id: 't-3', name: 'borrada', createdAt: 3, updatedAt: 3, deletedAt: 7 },
  ]
  const contents = [
    '<p>Hola <strong>mundo</strong> — café, niño, ñandú</p>',
    '<p>日本語のノート 中文笔记 مرحبا بالعالم हिन्दी русский</p>',
    '<p>$$\\int_0^1 x^2\\,dx = \\tfrac{1}{3}$$ y emoji 🧳🎉👩‍💻</p>',
    '',
    `<p>${'línea larga '.repeat(5000)}</p>`,
  ]
  const notes: Note[] = Array.from({ length: 120 }, (_, index) => ({
    id: `n-${index}`,
    title: index % 7 === 0 ? '' : `Nota ${index} ñ ✓`,
    content: contents[index % contents.length],
    folderId: [null, 'f-work', 'f-sub', 'f-old'][index % 4],
    tagIds: index % 3 === 0 ? ['t-1', 't-2'] : index % 5 === 0 ? ['t-3'] : [],
    createdAt: 1000 + index,
    updatedAt: 2000 + index * 3,
    deletedAt: index % 11 === 0 ? 3000 + index : null,
  }))
  return { folders, tags, notes }
}

function bytesOf(length: number, seed: number): Uint8Array {
  return Uint8Array.from({ length }, (_, index) => (index * seed + 13) % 256)
}

function subject(id: string, scheduleId: string, over: Partial<ScheduleSubject>): ScheduleSubject {
  return {
    id,
    scheduleId,
    name: id,
    days: [1],
    kind: null,
    modality: null,
    startMinutes: null,
    endMinutes: null,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 12,
    updatedAt: 22,
    deletedAt: null,
    ...over,
  }
}

async function fill() {
  const { folders, tags, notes } = library()
  await db.folders.bulkPut(folders)
  await db.tags.bulkPut(tags)
  await db.notes.bulkPut(notes)
  // Pinned notes, one of them taken off, with ranks that have decimals and are below zero.
  await db.pins.bulkPut([
    { noteId: 'n-1', rank: 2.5, updatedAt: 500, deletedAt: null },
    { noteId: 'n-2', rank: -0.25, updatedAt: 501, deletedAt: null },
    { noteId: 'n-3', rank: 7, updatedAt: 502, deletedAt: 600 },
  ])
  // A schedule with subjects of every kind (with and without hours, on several days), one more
  // in the trash, and a subject that was deleted.
  await db.schedules.bulkPut([
    { id: 's-1', name: 'Semestre 1 📚', createdAt: 10, updatedAt: 20, deletedAt: null },
    { id: 's-2', name: 'Viejo', createdAt: 11, updatedAt: 21, deletedAt: 30 },
  ])
  await db.scheduleSubjects.bulkPut([
    subject('sub-1', 's-1', {
      name: 'Cálculo I',
      days: [1, 3, 5],
      startMinutes: 480,
      endMinutes: 600,
    }),
    subject('sub-2', 's-1', {
      name: 'Taller',
      days: [6],
      kind: 'lab',
      modality: 'virtual',
      room: 'Lab 3',
    }),
    subject('sub-3', 's-1', { name: 'Borrada', days: [2], deletedAt: 40 }),
    subject('sub-4', 's-2', { name: 'Del horario viejo', days: [4], teacher: 'Ruiz' }),
  ])
  const sizes = [0, 1, 255, 70_000, 2_000_000]
  for (const [index, size] of sizes.entries()) {
    await db.images.put({
      id: `i-${index}`,
      noteId: `n-${index + 1}`,
      blob: new NodeBlob([bytesOf(size, index + 3)], { type: 'image/png' }),
      mimeType: 'image/png',
      width: 10 + index,
      height: 20 + index,
      createdAt: 100 + index,
      updatedAt: 200 + index,
      deletedAt: index === 2 ? 250 : null,
    })
  }
}

async function snapshot() {
  const pictures = await Promise.all(
    (await db.images.toArray()).map(async ({ blob, ...meta }) => ({
      ...meta,
      // Compared as text: a list of two million numbers is slow to compare.
      bytes: toBase64(new Uint8Array(await new Response(blob as Blob).arrayBuffer())),
    })),
  )
  const by = <T extends { id: string }>(items: T[]) =>
    items.sort((a, b) => a.id.localeCompare(b.id))
  return {
    notes: by(await db.notes.toArray()),
    folders: by(await db.folders.toArray()),
    tags: by(await db.tags.toArray()),
    images: by(pictures),
    pins: (await db.pins.toArray()).sort((a, b) => a.noteId.localeCompare(b.noteId)),
    schedules: by(await db.schedules.toArray()),
    scheduleSubjects: by(await db.scheduleSubjects.toArray()),
  }
}

describe('a backup of a full library', () => {
  it('comes back into an empty device exactly the same', async () => {
    await fill()
    const before = await snapshot()
    const exported = await exportBackup(new Set(), { now: NOW })
    expect(exported.counts).toEqual({ notes: 120, folders: 3, tags: 3, images: 5 })

    await clear()
    const result = await importWith(exported.bytes)
    expect(result.summary.notes).toEqual({ added: 120, updated: 0, unchanged: 0, skipped: 0 })
    expect(result.summary.schedules).toEqual({ added: 2, updated: 0, unchanged: 0, skipped: 0 })
    expect(result.summary.subjects).toEqual({ added: 4, updated: 0, unchanged: 0, skipped: 0 })
    expect(await snapshot()).toEqual(before)
  })

  it('changes nothing when it is imported on the device it came from', async () => {
    await fill()
    const before = await snapshot()
    const { bytes } = await exportBackup(new Set(), { now: NOW })
    const result = await importWith(bytes)
    expect(result.summary.notes).toMatchObject({ added: 0, updated: 0, unchanged: 120 })
    expect(result.summary.images).toMatchObject({ added: 0, updated: 0, unchanged: 5 })
    expect(result.summary.schedules).toMatchObject({ added: 0, updated: 0, unchanged: 2 })
    expect(result.summary.subjects).toMatchObject({ added: 0, updated: 0, unchanged: 4 })
    expect(await snapshot()).toEqual(before)
    expect(await db.pending.count()).toBe(0)
  })

  it('keeps what was written after the copy and brings back what was lost since', async () => {
    await fill()
    const { bytes } = await exportBackup(new Set(), { now: NOW })

    // After the copy: a new note, an edit of an old one, and a note removed for good.
    await db.notes.put({
      id: 'n-new',
      title: 'After',
      content: 'written later',
      folderId: null,
      tagIds: [],
      createdAt: 9000,
      updatedAt: 9000,
      deletedAt: null,
    })
    await db.notes.update('n-1', { content: 'edited later', updatedAt: 99_000 })
    await db.notes.delete('n-2')

    const result = await importWith(bytes)
    expect(result.summary.notes).toMatchObject({ added: 1, updated: 0 })
    // What was written after the copy stays as it is.
    expect((await db.notes.get('n-new'))?.content).toBe('written later')
    expect((await db.notes.get('n-1'))?.content).toBe('edited later')
    // What was lost since the copy comes back.
    expect((await db.notes.get('n-2'))?.title).toBe('Nota 2 ñ ✓')
    expect(await db.notes.count()).toBe(121)
  })

  it('does not bring back what was deleted for good, even if the copy has it', async () => {
    await fill()
    const { bytes } = await exportBackup(new Set(), { now: NOW })
    await db.notes.delete('n-4')
    await db.purges.put({ id: 'n-4', deletedAt: 1, purgedAt: 2, imageIds: [] })
    const result = await importWith(bytes)
    expect(result.summary.notes.skipped).toBe(1)
    expect(await db.notes.get('n-4')).toBeUndefined()
  })
})
