import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFolder } from '../folders/operations'
import { db } from '../notes/db'
import { addNote, deleteNote } from '../notes/operations'
import { declineAccount, getLinkGate, linkAccount } from './link'
import { holdChange, listPending } from './pending'

beforeEach(async () => {
  await db.notes.clear()
  await db.folders.clear()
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
