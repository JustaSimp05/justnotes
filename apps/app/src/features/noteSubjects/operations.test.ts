import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import { removeNoteSubject, setNoteSubject } from './operations'
import { listNoteSubjects } from './storage'

const note = {
  id: 'n',
  title: 'Limits',
  content: 'text',
  folderId: null,
  tagIds: [],
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
}

const subject = {
  id: 'math',
  scheduleId: 's',
  name: 'Math',
  days: [1 as const],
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
}

beforeEach(async () => {
  await Promise.all([db.notes.clear(), db.scheduleSubjects.clear(), db.noteSubjects.clear()])
  await db.notes.put(note)
  await db.scheduleSubjects.bulkPut([subject, { ...subject, id: 'physics', name: 'Physics' }])
})

describe('the subject of a note', () => {
  it('is put, changed and taken off without touching the note', async () => {
    expect(await setNoteSubject('n', 'math', 10)).toBe(true)
    expect(await setNoteSubject('n', 'math', 11)).toBe(false)
    expect(await setNoteSubject('n', 'physics', 12)).toBe(true)
    expect((await listNoteSubjects()).map((link) => link.subjectId)).toEqual(['physics'])

    expect(await removeNoteSubject('n', 13)).toBe(true)
    expect(await removeNoteSubject('n', 14)).toBe(false)
    expect(await listNoteSubjects()).toEqual([])
    expect(await db.noteSubjects.get('n')).toMatchObject({ deletedAt: 13 })
    expect(await db.notes.get('n')).toEqual(note)
  })

  it('refuses a note or a subject that is missing or deleted', async () => {
    expect(await setNoteSubject('other', 'math')).toBe(false)
    expect(await setNoteSubject('n', 'other')).toBe(false)
    await db.scheduleSubjects.update('math', { deletedAt: 5 })
    expect(await setNoteSubject('n', 'math')).toBe(false)
    await db.notes.update('n', { deletedAt: 5 })
    expect(await setNoteSubject('n', 'physics')).toBe(false)
    expect(await db.noteSubjects.count()).toBe(0)
  })
})
