import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { JustNotesDatabase } from './db'

describe('database upgrade', () => {
  it('adds folderId: null to notes saved before folders existed', async () => {
    const legacy = new Dexie('legacy-notes')
    legacy.version(2).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
    })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Old',
      content: 'Text',
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-notes')
    expect(await upgraded.notes.get('a')).toEqual({
      id: 'a',
      title: 'Old',
      content: 'Text',
      folderId: null,
      createdAt: 1000,
      updatedAt: 1000,
      deletedAt: null,
    })
    await upgraded.delete()
  })
})
