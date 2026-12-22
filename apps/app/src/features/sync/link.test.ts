import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { pinNote, unpinNote } from '../pins/operations'
import { createTagNamed } from '../tags/operations'
import {
  FOLDERS_CURSOR_KEY,
  NOTES_CURSOR_KEY,
  declineAccount,
  getLinkGate,
  linkAccount,
} from './link'
import { holdChange, listPending } from './pending'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
  await db.tags.clear()
  await db.pins.clear()
  await db.images.clear()
  await db.pending.clear()
  await db.serverRevisions.clear()
  await db.syncState.clear()
})

async function ids() {
  return (await listPending()).map((change) => `${change.kind}:${change.id}`).sort()
}

describe('getLinkGate', () => {
  it('is first-time when no account was ever linked', async () => {
    expect(await getLinkGate('ana@example.com')).toBe('first-time')
  })

  it('is ready for the account that is linked, whatever the case of the email', async () => {
    await linkAccount('ana@example.com')
    expect(await getLinkGate('ana@example.com')).toBe('ready')
    expect(await getLinkGate('  Ana@Example.COM ')).toBe('ready')
  })

  it('asks the user when another account was linked', async () => {
    await linkAccount('ana@example.com')
    expect(await getLinkGate('luis@example.com')).toBe('choose')
  })

  it('is declined after the user said no to that account, and only for that one', async () => {
    await linkAccount('ana@example.com')
    await declineAccount('luis@example.com')
    expect(await getLinkGate('luis@example.com')).toBe('declined')
    expect(await getLinkGate('maria@example.com')).toBe('choose')
    expect(await getLinkGate('ana@example.com')).toBe('ready')
  })
})

describe('linkAccount', () => {
  it('writes down every note and folder, the deleted ones too', async () => {
    const live = await addNote({ title: 'Live' })
    const gone = await addNote({ title: 'Gone' })
    await deleteNote(gone.id)
    const folder = await addFolder({ name: 'F' })
    await db.pending.clear()

    await linkAccount('ana@example.com')

    expect(await ids()).toEqual(
      [`note:${live.id}`, `note:${gone.id}`, `folder:${folder.id}`].sort(),
    )
  })

  it('writes down the tags too, the deleted ones included', async () => {
    const created = await createTagNamed('Travel')
    if (!created.ok) throw new Error(created.reason)
    await db.pending.clear()

    await linkAccount('ana@example.com')

    expect(await ids()).toEqual([`tag:${created.tag.id}`])
  })

  it('writes down the pins too, the ones taken off included', async () => {
    const a = await addNote({ title: 'A' })
    const b = await addNote({ title: 'B' })
    await pinNote(a.id)
    await pinNote(b.id)
    await unpinNote(b.id)
    await db.pending.clear()

    await linkAccount('ana@example.com')

    expect((await ids()).filter((entry) => entry.startsWith('pin:'))).toEqual(
      [`pin:${a.id}`, `pin:${b.id}`].sort(),
    )
  })

  it('does not delete or change anything on the device', async () => {
    const note = await addNote({ title: 'Mine', content: 'Text' })
    const before = await db.notes.get(note.id)
    await linkAccount('ana@example.com')
    expect(await db.notes.get(note.id)).toEqual(before)
    expect(await db.notes.count()).toBe(1)
  })

  it('does nothing the second time for the same account', async () => {
    await addNote({ title: 'A' })
    await linkAccount('ana@example.com')
    await db.pending.clear()
    await linkAccount('ana@example.com')
    expect(await listPending()).toEqual([])
  })

  it('works on a device with no notes', async () => {
    await linkAccount('ana@example.com')
    expect(await getLinkGate('ana@example.com')).toBe('ready')
    expect(await listPending()).toEqual([])
  })

  it('forgets what the other account knew, and its held conflicts, when the account changes', async () => {
    const note = await addNote({ title: 'A' })
    await linkAccount('ana@example.com')
    await db.serverRevisions.put({ kind: 'note', id: note.id, revision: 7 })
    await holdChange('note', note.id)

    await linkAccount('luis@example.com')

    expect(await db.serverRevisions.count()).toBe(0)
    const [change] = await listPending()
    expect(change).toMatchObject({ kind: 'note', id: note.id })
    expect(change.held).toBeUndefined()
    expect(await getLinkGate('luis@example.com')).toBe('ready')
    expect(await getLinkGate('ana@example.com')).toBe('choose')
  })

  it('starts the changes of the account from the beginning when the account changes', async () => {
    await linkAccount('ana@example.com')
    await db.syncState.bulkPut([
      { key: NOTES_CURSOR_KEY, value: '50' },
      { key: FOLDERS_CURSOR_KEY, value: '60' },
    ])
    await linkAccount('luis@example.com')
    expect(await db.syncState.get(NOTES_CURSOR_KEY)).toBeUndefined()
    expect(await db.syncState.get(FOLDERS_CURSOR_KEY)).toBeUndefined()
  })

  it('keeps the place reached when the same account is linked again', async () => {
    await linkAccount('ana@example.com')
    await db.syncState.put({ key: NOTES_CURSOR_KEY, value: '50' })
    await linkAccount('ana@example.com')
    expect((await db.syncState.get(NOTES_CURSOR_KEY))?.value).toBe('50')
  })

  it('clears a previous no when the user says yes later', async () => {
    await linkAccount('ana@example.com')
    await declineAccount('luis@example.com')
    await linkAccount('luis@example.com')
    expect(await getLinkGate('luis@example.com')).toBe('ready')
  })
})

describe('declineAccount', () => {
  it('sends nothing and changes nothing', async () => {
    await addNote({ title: 'A' })
    await linkAccount('ana@example.com')
    await db.pending.clear()
    await declineAccount('luis@example.com')
    expect(await listPending()).toEqual([])
    expect(await db.notes.count()).toBe(1)
  })
})

describe('the account is remembered by its id', () => {
  it('stays linked when the email of the account changes', async () => {
    await linkAccount('ana@example.com', 1000, 'user-1')
    expect(await getLinkGate('new@example.com', 'user-1')).toBe('ready')
  })

  it('takes over a link made by email without sending everything again', async () => {
    await addNote({ title: 'Mine' })
    await linkAccount('ana@example.com', 1000)
    await db.pending.clear()
    await db.syncState.put({ key: NOTES_CURSOR_KEY, value: '7' })

    expect(await getLinkGate('Ana@example.com', 'user-1')).toBe('ready')

    expect(await listPending()).toEqual([])
    expect((await db.syncState.get(NOTES_CURSOR_KEY))?.value).toBe('7')
    expect(await getLinkGate('new@example.com', 'user-1')).toBe('ready')
  })

  it('still asks for another account', async () => {
    await linkAccount('ana@example.com', 1000, 'user-1')
    expect(await getLinkGate('eva@example.com', 'user-2')).toBe('choose')
    await declineAccount('eva@example.com', 'user-2')
    expect(await getLinkGate('eva@example.com', 'user-2')).toBe('declined')
  })
})
