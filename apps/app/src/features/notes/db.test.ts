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
      tagIds: [],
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

describe('database version 5', () => {
  it('adds the tables of the sync and keeps what was there', async () => {
    const legacy = new Dexie('legacy-before-sync')
    legacy
      .version(4)
      .stores({ notes: 'id, updatedAt', folders: 'id, updatedAt', images: 'id, noteId' })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Kept',
      content: 'Text',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-sync')
    expect((await upgraded.notes.get('a'))?.title).toBe('Kept')
    // Nothing is waiting: the first sync looks at everything on its own.
    expect(await upgraded.pending.count()).toBe(0)
    expect(await upgraded.syncState.count()).toBe(0)
    await upgraded.pending.put({ kind: 'note', id: 'a', version: 1, queuedAt: 1 })
    expect(await upgraded.pending.get(['note', 'a'])).toMatchObject({ version: 1 })
    await upgraded.delete()
  })
})

describe('database version 6', () => {
  it('adds the table of server revisions and keeps what was there', async () => {
    const legacy = new Dexie('legacy-before-revisions')
    legacy.version(5).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
    })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Kept',
      content: 'Text',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await legacy.table('pending').put({ kind: 'note', id: 'a', version: 2, queuedAt: 5 })
    await legacy.table('syncState').put({ key: 'deviceId', value: 'device-1' })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-revisions')
    expect((await upgraded.notes.get('a'))?.title).toBe('Kept')
    expect(await upgraded.pending.get(['note', 'a'])).toMatchObject({ version: 2 })
    expect((await upgraded.syncState.get('deviceId'))?.value).toBe('device-1')
    expect(await upgraded.serverRevisions.count()).toBe(0)
    await upgraded.serverRevisions.put({ kind: 'note', id: 'a', revision: 3 })
    expect(await upgraded.serverRevisions.get(['note', 'a'])).toMatchObject({ revision: 3 })
    await upgraded.delete()
  })
})

describe('database version 7', () => {
  it('adds the table of conflicts and keeps what was there', async () => {
    const legacy = new Dexie('legacy-before-conflicts')
    legacy.version(6).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
    })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Kept',
      content: 'Text',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await legacy
      .table('pending')
      .put({ kind: 'note', id: 'a', version: 1, queuedAt: 1, held: true })
    await legacy.table('serverRevisions').put({ kind: 'note', id: 'a', revision: 4 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-conflicts')
    expect((await upgraded.notes.get('a'))?.title).toBe('Kept')
    expect(await upgraded.pending.get(['note', 'a'])).toMatchObject({ held: true })
    expect(await upgraded.serverRevisions.get(['note', 'a'])).toMatchObject({ revision: 4 })
    expect(await upgraded.conflicts.count()).toBe(0)
    await upgraded.delete()
  })
})

describe('database version 8', () => {
  it('adds the table of notes deleted for good and keeps what was there', async () => {
    const legacy = new Dexie('legacy-before-purges')
    legacy.version(7).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
    })
    await legacy.table('notes').put({
      id: 'a',
      title: 'Kept',
      content: 'Text',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: 5,
    })
    await legacy.table('pending').put({ kind: 'note', id: 'a', version: 1, queuedAt: 1 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-purges')
    expect((await upgraded.notes.get('a'))?.title).toBe('Kept')
    expect(await upgraded.pending.get(['note', 'a'])).toMatchObject({ version: 1 })
    expect(await upgraded.purges.count()).toBe(0)
    await upgraded.purges.put({ id: 'a', deletedAt: 5, purgedAt: 9, imageIds: ['i'] })
    expect(await upgraded.purges.get('a')).toMatchObject({ purgedAt: 9, imageIds: ['i'] })
    await upgraded.delete()
  })
})

describe('database version 9', () => {
  it('changes the name of the color of a folder into its hex and keeps the rest', async () => {
    const legacy = new Dexie('legacy-folder-colors')
    legacy.version(8).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
    })
    const base = { parentId: null, createdAt: 1000, updatedAt: 1000, deletedAt: null }
    await legacy.table('folders').bulkPut([
      { id: 'a', name: 'Red one', color: 'red', ...base },
      { id: 'b', name: 'Blue one', color: 'blue', ...base },
      { id: 'c', name: 'Gray one', color: 'gray', ...base },
      { id: 'd', name: 'No color', ...base },
      { id: 'e', name: 'Odd', color: 'mauve', ...base },
      { id: 'f', name: 'Already', color: '#c580bb', ...base },
    ])
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-folder-colors')
    expect((await upgraded.folders.get('a'))?.color).toBe('#dc2626')
    expect((await upgraded.folders.get('b'))?.color).toBe('#2563eb')
    expect((await upgraded.folders.get('c'))?.color).toBe('#6b7280')
    expect(await upgraded.folders.get('d')).toEqual({ id: 'd', name: 'No color', ...base })
    expect((await upgraded.folders.get('e'))?.color).toBe('mauve')
    expect((await upgraded.folders.get('f'))?.color).toBe('#c580bb')
    expect((await upgraded.folders.get('a'))?.name).toBe('Red one')
    await upgraded.delete()
  })
})

describe('database version 10', () => {
  it('gives every note an empty list of tags and adds the tags table, keeping the rest', async () => {
    const legacy = new Dexie('legacy-before-tags')
    legacy.version(9).stores({
      notes: 'id, updatedAt',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
    })
    await legacy.table('notes').bulkPut([
      {
        id: 'a',
        title: 'One',
        content: 'x',
        folderId: null,
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
      },
      {
        id: 'b',
        title: 'Two',
        content: 'y',
        folderId: 'f',
        createdAt: 2,
        updatedAt: 2,
        deletedAt: 5,
      },
    ])
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-tags')
    expect(await upgraded.notes.get('a')).toEqual({
      id: 'a',
      title: 'One',
      content: 'x',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    expect((await upgraded.notes.get('b'))?.tagIds).toEqual([])
    expect(await upgraded.tags.count()).toBe(0)
    await upgraded.delete()
  })

  it('finds the notes of a tag by its index', async () => {
    const fresh = new JustNotesDatabase('tag-index')
    const base = { content: '', folderId: null, createdAt: 1, updatedAt: 1, deletedAt: null }
    await fresh.notes.bulkPut([
      { id: 'a', title: 'A', tagIds: ['t1', 't2'], ...base },
      { id: 'b', title: 'B', tagIds: ['t2'], ...base },
      { id: 'c', title: 'C', tagIds: [], ...base },
    ])
    expect((await fresh.notes.where('tagIds').equals('t2').primaryKeys()).sort()).toEqual([
      'a',
      'b',
    ])
    expect(await fresh.notes.where('tagIds').equals('t1').primaryKeys()).toEqual(['a'])
    await fresh.delete()
  })
})

describe('database version 11', () => {
  it('adds the history of versions and leaves every note, folder, tag and picture as it was', async () => {
    const legacy = new Dexie('legacy-before-versions')
    legacy.version(10).stores({
      notes: 'id, updatedAt, *tagIds',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
      tags: 'id, updatedAt',
    })
    const note = {
      id: 'a',
      title: 'Mine',
      content: '<p>Keep me</p>',
      folderId: 'f',
      tagIds: ['t'],
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    }
    const trashed = { ...note, id: 'b', title: 'In the trash', deletedAt: 9 }
    const folder = {
      id: 'f',
      name: 'Work',
      parentId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const tag = { id: 't', name: 'idea', createdAt: 1, updatedAt: 1, deletedAt: null }
    await legacy.table('notes').bulkPut([note, trashed])
    await legacy.table('folders').put(folder)
    await legacy.table('tags').put(tag)
    await legacy.table('pending').put({ kind: 'note', id: 'a', changedAt: 3 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-versions')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.notes.get('b')).toEqual(trashed)
    expect(await upgraded.folders.get('f')).toEqual(folder)
    expect(await upgraded.tags.get('t')).toEqual(tag)
    expect(await upgraded.pending.count()).toBe(1)
    expect(await upgraded.versionHistory.count()).toBe(0)
    await upgraded.delete()
  })
})

describe('database version 12', () => {
  it('adds the pins table and leaves every note, folder, tag, picture and change as it was', async () => {
    const legacy = new Dexie('legacy-before-pins')
    legacy.version(11).stores({
      notes: 'id, updatedAt, *tagIds',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
      tags: 'id, updatedAt',
      versionHistory: 'version, firstRunAt',
    })
    const note = {
      id: 'a',
      title: 'Mine',
      content: '<p>Keep me</p>',
      folderId: 'f',
      tagIds: ['t'],
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    }
    const trashed = { ...note, id: 'b', title: 'In the trash', deletedAt: 9 }
    const folder = {
      id: 'f',
      name: 'Work',
      parentId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const tag = { id: 't', name: 'idea', createdAt: 1, updatedAt: 1, deletedAt: null }
    const picture = { id: 'p', noteId: 'a', mimeType: 'image/png', width: 1, height: 1 }
    const entry = { version: '0.9.0-alpha.4', firstRunAt: 5 }
    await legacy.table('notes').bulkPut([note, trashed])
    await legacy.table('folders').put(folder)
    await legacy.table('tags').put(tag)
    await legacy.table('images').put(picture)
    await legacy.table('versionHistory').put(entry)
    await legacy.table('pending').put({ kind: 'note', id: 'a', changedAt: 3 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-pins')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.notes.get('b')).toEqual(trashed)
    expect(await upgraded.folders.get('f')).toEqual(folder)
    expect(await upgraded.tags.get('t')).toEqual(tag)
    expect(await upgraded.images.get('p')).toEqual(picture)
    expect(await upgraded.versionHistory.get('0.9.0-alpha.4')).toEqual(entry)
    expect(await upgraded.pending.count()).toBe(1)
    expect(await upgraded.pins.count()).toBe(0)
    // The new table works.
    await upgraded.pins.put({ noteId: 'a', rank: 0, updatedAt: 1, deletedAt: null })
    expect(await upgraded.pins.get('a')).toMatchObject({ rank: 0 })
    await upgraded.delete()
  })
})

describe('database version 13', () => {
  it('adds the tables of the schedules and leaves every note, folder, tag, picture, pin and change as it was', async () => {
    const legacy = new Dexie('legacy-before-schedules')
    legacy.version(12).stores({
      notes: 'id, updatedAt, *tagIds',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
      tags: 'id, updatedAt',
      versionHistory: 'version, firstRunAt',
      pins: 'noteId',
    })
    const note = {
      id: 'a',
      title: 'Mine',
      content: '{"type":"doc","content":[{"type":"table","content":[]}]}',
      folderId: 'f',
      tagIds: ['t'],
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    }
    const trashed = { ...note, id: 'b', title: 'In the trash', deletedAt: 9 }
    const folder = {
      id: 'f',
      name: 'Work',
      parentId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const tag = { id: 't', name: 'idea', createdAt: 1, updatedAt: 1, deletedAt: null }
    const picture = {
      id: 'p',
      noteId: 'a',
      mimeType: 'image/png',
      width: 1,
      height: 1,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const pin = { noteId: 'a', rank: 0, updatedAt: 4, deletedAt: null }
    await legacy.table('notes').bulkPut([note, trashed])
    await legacy.table('folders').put(folder)
    await legacy.table('tags').put(tag)
    await legacy.table('images').put(picture)
    await legacy.table('pins').put(pin)
    await legacy.table('pending').put({ kind: 'note', id: 'a', changedAt: 3 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-schedules')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.notes.get('b')).toEqual(trashed)
    expect(await upgraded.folders.get('f')).toEqual(folder)
    expect(await upgraded.tags.get('t')).toEqual(tag)
    expect(await upgraded.images.get('p')).toEqual(picture)
    expect(await upgraded.pins.get('a')).toEqual(pin)
    expect(await upgraded.pending.count()).toBe(1)
    expect(await upgraded.schedules.count()).toBe(0)
    expect(await upgraded.scheduleSubjects.count()).toBe(0)

    // The new tables work, and the subjects of a schedule are found by its id.
    await upgraded.schedules.put({
      id: 's1',
      name: 'Semester 1',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await upgraded.scheduleSubjects.bulkPut(
      ['x', 'y'].map((id, index) => ({
        id,
        scheduleId: index === 0 ? 's1' : 's2',
        name: id,
        days: [1],
        kind: null,
        modality: null,
        startMinutes: null,
        endMinutes: null,
        room: '',
        teacher: '',
        color: '#2563eb',
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
      })),
    )
    expect((await upgraded.schedules.get('s1'))?.name).toBe('Semester 1')
    expect(
      (await upgraded.scheduleSubjects.where('scheduleId').equals('s1').toArray()).map(
        (subject) => subject.id,
      ),
    ).toEqual(['x'])
    await upgraded.delete()
  })
})

describe('database version 14', () => {
  it('adds the table of the restore points and leaves every note, folder, tag, picture, pin, schedule and change as it was', async () => {
    const legacy = new Dexie('legacy-before-restore-points')
    legacy.version(13).stores({
      notes: 'id, updatedAt, *tagIds',
      folders: 'id, updatedAt',
      images: 'id, noteId',
      pending: '[kind+id]',
      syncState: 'key',
      serverRevisions: '[kind+id]',
      conflicts: '[kind+id]',
      purges: 'id',
      tags: 'id, updatedAt',
      versionHistory: 'version, firstRunAt',
      pins: 'noteId',
      schedules: 'id, updatedAt',
      scheduleSubjects: 'id, scheduleId, updatedAt',
    })
    const note = {
      id: 'a',
      title: 'Mine',
      content: '{"type":"doc","content":[]}',
      folderId: 'f',
      tagIds: ['t'],
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    }
    const trashed = { ...note, id: 'b', title: 'In the trash', deletedAt: 9 }
    const folder = {
      id: 'f',
      name: 'Work',
      parentId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const tag = { id: 't', name: 'idea', createdAt: 1, updatedAt: 1, deletedAt: null }
    const schedule = { id: 's', name: 'Semester', createdAt: 1, updatedAt: 1, deletedAt: null }
    const pin = { noteId: 'a', rank: 0, updatedAt: 4, deletedAt: null }
    await legacy.table('notes').bulkPut([note, trashed])
    await legacy.table('folders').put(folder)
    await legacy.table('tags').put(tag)
    await legacy.table('schedules').put(schedule)
    await legacy.table('pins').put(pin)
    await legacy.table('pending').put({ kind: 'note', id: 'a', changedAt: 3 })
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-restore-points')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.notes.get('b')).toEqual(trashed)
    expect(await upgraded.folders.get('f')).toEqual(folder)
    expect(await upgraded.tags.get('t')).toEqual(tag)
    expect(await upgraded.schedules.get('s')).toEqual(schedule)
    expect(await upgraded.pins.get('a')).toEqual(pin)
    expect(await upgraded.pending.count()).toBe(1)
    expect(await upgraded.restorePoints.count()).toBe(0)

    // The new table works, and its points come out newest first.
    const data = { notes: [], folders: [], tags: [], schedules: [], scheduleSubjects: [] }
    const counts = { notes: 0, folders: 0, tags: 0, schedules: 0, subjects: 0 }
    await upgraded.restorePoints.bulkPut(
      [10, 30, 20].map((createdAt) => ({
        id: `p${createdAt}`,
        createdAt,
        reason: 'automatic' as const,
        stamp: '',
        counts,
        data,
      })),
    )
    expect(
      (await upgraded.restorePoints.orderBy('createdAt').reverse().toArray()).map(
        (point) => point.id,
      ),
    ).toEqual(['p30', 'p20', 'p10'])
    await upgraded.delete()
  })

  it('keeps everything when the subjects of the notes are added', async () => {
    const legacy = new Dexie('legacy-before-note-subjects')
    legacy.version(14).stores({
      notes: 'id, updatedAt, *tagIds',
      scheduleSubjects: 'id, scheduleId, updatedAt',
      pins: 'noteId',
    })
    const note = {
      id: 'a',
      title: 'Kept',
      content: 'text',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 3,
      deletedAt: null,
    }
    const pin = { noteId: 'a', rank: 0, updatedAt: 4, deletedAt: null }
    await legacy.table('notes').put(note)
    await legacy.table('pins').put(pin)
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-note-subjects')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.pins.get('a')).toEqual(pin)
    expect(await upgraded.noteSubjects.count()).toBe(0)
    await upgraded.delete()
  })

  it('keeps everything when the history of the notes is added', async () => {
    const legacy = new Dexie('legacy-before-note-versions')
    legacy.version(15).stores({
      notes: 'id, updatedAt, *tagIds',
      pins: 'noteId',
      noteSubjects: 'noteId, subjectId',
    })
    const note = {
      id: 'a',
      title: 'Kept',
      content: 'text',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 3,
      deletedAt: null,
    }
    const link = { noteId: 'a', subjectId: 's', updatedAt: 4, deletedAt: null }
    await legacy.table('notes').put(note)
    await legacy.table('noteSubjects').put(link)
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-note-versions')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.noteSubjects.get('a')).toEqual(link)
    expect(await upgraded.noteVersions.count()).toBe(0)
    await upgraded.delete()
  })

  it('keeps everything when the attached files are added', async () => {
    const legacy = new Dexie('legacy-before-attachments')
    legacy.version(16).stores({ notes: 'id, updatedAt, *tagIds', noteVersions: 'id, noteId' })
    const note = {
      id: 'a',
      title: 'Kept',
      content: 'text',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 3,
      deletedAt: null,
    }
    const version = { id: 'v', noteId: 'a', title: 'Old', content: 'was', savedAt: 1, createdAt: 2 }
    await legacy.table('notes').put(note)
    await legacy.table('noteVersions').put(version)
    legacy.close()

    const upgraded = new JustNotesDatabase('legacy-before-attachments')
    expect(await upgraded.notes.get('a')).toEqual(note)
    expect(await upgraded.noteVersions.get('v')).toEqual(version)
    expect(await upgraded.attachments.count()).toBe(0)
    await upgraded.delete()
  })
})
