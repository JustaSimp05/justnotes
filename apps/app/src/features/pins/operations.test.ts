import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { getNote } from '../notes/storage'
import { movePinnedNote, pinNote, unpinNote } from './operations'
import { getPin, listAllPins, listPins } from './storage'

beforeEach(async () => {
  await db.notes.clear()
  await db.pins.clear()
  await db.pending.clear()
})

const idsOf = async () => (await listPins()).map((pin) => pin.noteId)

describe('pinNote', () => {
  it('pins notes so the last one pinned is first', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    const c = await addNote({ title: 'C' })
    expect(await pinNote(a.id)).toBe(true)
    expect(await pinNote(b.id)).toBe(true)
    expect(await pinNote(c.id)).toBe(true)
    expect(await idsOf()).toEqual([c.id, b.id, a.id])
  })

  it('does not change the note it pins', async () => {
    const note = await addNote({ title: 'A', content: 'text' })
    await pinNote(note.id, 9000)
    expect(await getNote(note.id)).toEqual(note)
  })

  it('leaves a note that is pinned already where it is', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await pinNote(a.id)
    await pinNote(b.id)
    expect(await pinNote(a.id)).toBe(false)
    expect(await idsOf()).toEqual([b.id, a.id])
  })

  it('does not pin a note that is in the trash or that does not exist', async () => {
    const gone = await addNote({ title: 'Gone' })
    await deleteNote(gone.id)
    expect(await pinNote(gone.id)).toBe(false)
    expect(await pinNote('nope')).toBe(false)
    expect(await listAllPins()).toEqual([])
  })
})

describe('unpinNote', () => {
  it('takes the pin off, keeping it as a deleted one, and the note is not touched', async () => {
    const note = await addNote({ title: 'A' })
    await pinNote(note.id, 100)
    expect(await unpinNote(note.id, 200)).toBe(true)
    expect(await listPins()).toEqual([])
    expect(await getPin(note.id)).toMatchObject({ deletedAt: 200, updatedAt: 200 })
    expect(await getNote(note.id)).toEqual(note)
  })

  it('does nothing for a note that is not pinned', async () => {
    const note = await addNote({ title: 'A' })
    expect(await unpinNote(note.id)).toBe(false)
    expect(await listAllPins()).toEqual([])
  })

  it('pins a note again at the top after it was taken off', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await pinNote(a.id)
    await pinNote(b.id)
    await unpinNote(a.id)
    expect(await pinNote(a.id)).toBe(true)
    expect(await idsOf()).toEqual([a.id, b.id])
    expect((await listAllPins()).filter((pin) => pin.noteId === a.id)).toHaveLength(1)
  })
})

describe('movePinnedNote', () => {
  async function three() {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    const c = await addNote({ title: 'C' })
    for (const note of [a, b, c]) await pinNote(note.id)
    return { a, b, c }
  }

  it('moves a pinned note to another place among the pinned ones', async () => {
    const { a, b, c } = await three()
    expect(await idsOf()).toEqual([c.id, b.id, a.id])
    await movePinnedNote([c.id, b.id, a.id], a.id, 0)
    expect(await idsOf()).toEqual([a.id, c.id, b.id])
    await movePinnedNote([a.id, c.id, b.id], a.id, 1)
    expect(await idsOf()).toEqual([c.id, a.id, b.id])
  })

  it('only moves among the notes of the list it is given, not the others', async () => {
    const { a, b, c } = await three()
    // The list of a folder has a and c only: b is from another folder.
    const before = await getPin(b.id)
    await movePinnedNote([c.id, a.id], a.id, 0)
    expect(await getPin(b.id)).toEqual(before)
    const order = await idsOf()
    expect(order.indexOf(a.id)).toBeLessThan(order.indexOf(c.id))
  })

  it('does nothing when the note does not move', async () => {
    const { a, b, c } = await three()
    expect(await movePinnedNote([c.id, b.id, a.id], b.id, 1)).toBe(0)
  })
})
