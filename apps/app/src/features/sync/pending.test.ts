import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { clearSent, listPending, recordChange } from './pending'

beforeEach(async () => {
  await db.pending.clear()
})

describe('recordChange', () => {
  it('writes down a thing that changed', async () => {
    await recordChange('note', 'a', 100)
    expect(await listPending()).toEqual([{ kind: 'note', id: 'a', version: 1, queuedAt: 100 }])
  })

  it('keeps one entry per thing, however many times it changes', async () => {
    await recordChange('note', 'a', 100)
    await recordChange('note', 'a', 200)
    await recordChange('note', 'a', 300)
    expect(await listPending()).toEqual([{ kind: 'note', id: 'a', version: 3, queuedAt: 300 }])
  })

  it('does not mix a note and a folder with the same id', async () => {
    await recordChange('note', 'same', 100)
    await recordChange('folder', 'same', 200)
    expect(await listPending()).toHaveLength(2)
  })
})

describe('listPending', () => {
  it('gives the oldest first', async () => {
    await recordChange('note', 'late', 300)
    await recordChange('folder', 'early', 100)
    await recordChange('note', 'middle', 200)
    expect((await listPending()).map((change) => change.id)).toEqual(['early', 'middle', 'late'])
  })

  it('is empty when nothing changed', async () => {
    expect(await listPending()).toEqual([])
  })
})

describe('clearSent', () => {
  it('forgets what was sent', async () => {
    await recordChange('note', 'a', 100)
    await recordChange('folder', 'f', 200)
    await clearSent(await listPending())
    expect(await listPending()).toEqual([])
  })

  it('keeps a thing that changed again while it was being sent', async () => {
    await recordChange('note', 'a', 100)
    const sent = await listPending()
    // The user edits the note again before the send ends.
    await recordChange('note', 'a', 100)
    await clearSent(sent)
    expect(await listPending()).toEqual([{ kind: 'note', id: 'a', version: 2, queuedAt: 100 }])
  })

  it('does not break when what was sent is already gone', async () => {
    await clearSent([{ kind: 'note', id: 'ghost', version: 1, queuedAt: 1 }])
    expect(await listPending()).toEqual([])
  })
})
