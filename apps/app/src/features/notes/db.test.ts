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

describe('database version 4', () => {
  it('adds the pictures table and keeps the notes and folders that were there', async () => {
    const legacy = new Dexie('legacy-before-images')
    legacy.version(3).stores({ notes: 'id, updatedAt', folders: 'id, updatedAt' })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Kept',
      content: 'Text',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await legacy.table('folders').put({
      id: 'f',
      name: 'Kept',
      parentId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-images')
    expect((await upgraded.notes.get('a'))?.title).toBe('Kept')
    expect((await upgraded.folders.get('f'))?.name).toBe('Kept')
    expect(await upgraded.images.count()).toBe(0)
    await upgraded.delete()
  })
})
