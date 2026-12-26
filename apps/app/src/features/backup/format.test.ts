import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { BACKUP_FILE, backupFileName, packBackup, unpackBackup } from './format'
import { BackupError } from './types'
import type { BackupData, BackupErrorCode } from './types'

const data: BackupData = {
  notes: [
    {
      id: 'n1',
      title: 'Trip',
      content: '<p>Pack 🧳 and café</p>',
      folderId: 'f1',
      tagIds: ['t1'],
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    },
    {
      id: 'n2',
      title: 'Old',
      content: '',
      folderId: null,
      tagIds: [],
      createdAt: 3,
      updatedAt: 4,
      deletedAt: 9,
    },
  ],
  folders: [
    {
      id: 'f1',
      name: 'Work',
      parentId: null,
      color: '#112233',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    },
  ],
  tags: [{ id: 't1', name: 'idea', createdAt: 1, updatedAt: 1, deletedAt: null }],
  attachments: [],
  images: [
    {
      id: 'i1',
      noteId: 'n1',
      mimeType: 'image/png',
      width: 2,
      height: 3,
      createdAt: 5,
      updatedAt: 6,
      deletedAt: null,
      bytes: new Uint8Array([137, 80, 78, 71, 0, 255]),
    },
  ],
  pins: [
    { noteId: 'n1', rank: 2.5, updatedAt: 7, deletedAt: null },
    { noteId: 'n2', rank: -1, updatedAt: 8, deletedAt: 8 },
  ],
  noteSubjects: [{ noteId: 'n1', subjectId: 'u1', updatedAt: 7, deletedAt: null }],
  schedules: [{ id: 's1', name: 'Semestre 1 📚', createdAt: 1, updatedAt: 2, deletedAt: null }],
  scheduleSubjects: [
    {
      id: 'u1',
      scheduleId: 's1',
      name: 'Cálculo',
      days: [1, 3],
      kind: 'class',
      modality: 'virtual',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-1',
      teacher: 'Ruiz',
      color: '#2563eb',
      createdAt: 1,
      updatedAt: 2,
      deletedAt: null,
    },
    {
      id: 'u2',
      scheduleId: 's1',
      name: 'Taller',
      days: [6],
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
      color: '#16a34a',
      createdAt: 3,
      updatedAt: 4,
      deletedAt: 9,
    },
  ],
}

const pack = (value: BackupData = data) => packBackup(value, { now: 1000, appVersion: '0.9.0' })

function manifestWith(changes: Record<string, unknown>): Uint8Array {
  const base = {
    app: 'justnotes',
    formatVersion: 1,
    createdAt: 1000,
    appVersion: '0.9.0',
    notes: [],
    folders: [],
    tags: [],
    images: [],
    attachments: [],
  }
  return zipSync({ [BACKUP_FILE]: strToU8(JSON.stringify({ ...base, ...changes })) })
}

function codeOf(bytes: Uint8Array, maxBytes?: number): BackupErrorCode | 'no error' {
  try {
    unpackBackup(bytes, { maxBytes })
    return 'no error'
  } catch (error) {
    if (error instanceof BackupError) return error.code
    throw error
  }
}

describe('packBackup and unpackBackup', () => {
  it('gives back exactly what was packed, pictures included', () => {
    const { data: back, info } = unpackBackup(pack())
    expect(back).toEqual(data)
    expect(info).toEqual({ formatVersion: 1, createdAt: 1000, appVersion: '0.9.0' })
  })

  it('packs an empty backup', () => {
    const empty: BackupData = {
      notes: [],
      folders: [],
      tags: [],
      images: [],
      attachments: [],
      pins: [],
      noteSubjects: [],
      schedules: [],
      scheduleSubjects: [],
    }
    expect(unpackBackup(pack(empty)).data).toEqual(empty)
  })

  it('keeps the trash and the tags of a note', () => {
    const { data: back } = unpackBackup(pack())
    expect(back.notes.find((note) => note.id === 'n2')?.deletedAt).toBe(9)
    expect(back.notes.find((note) => note.id === 'n1')?.tagIds).toEqual(['t1'])
  })
})

describe('unpackBackup refuses what it cannot trust', () => {
  it('says a file that is not a zip is not a zip', () => {
    expect(codeOf(strToU8('hello'))).toBe('not-a-zip')
    expect(codeOf(new Uint8Array())).toBe('not-a-zip')
  })

  it('says a zip with no backup.json, or of another app, is not a backup', () => {
    expect(codeOf(zipSync({ 'a.txt': strToU8('x') }))).toBe('not-a-backup')
    expect(codeOf(manifestWith({ app: 'other' }))).toBe('not-a-backup')
  })

  it('refuses a backup made by a newer format, and a broken version', () => {
    expect(codeOf(manifestWith({ formatVersion: 2 }))).toBe('newer-format')
    expect(codeOf(manifestWith({ formatVersion: 'x' }))).toBe('corrupt')
    expect(codeOf(manifestWith({ formatVersion: 0 }))).toBe('corrupt')
  })

  it('reads a backup made before notes could be pinned as one without pins', () => {
    expect(unpackBackup(manifestWith({})).data.pins).toEqual([])
  })

  it('keeps the pins with their decimal and negative ranks, and refuses broken ones', () => {
    const good = { noteId: 'n1', rank: -0.125, updatedAt: 1, deletedAt: null }
    expect(unpackBackup(manifestWith({ pins: [good] })).data.pins).toEqual([good])
    expect(codeOf(manifestWith({ pins: [{ ...good, rank: 'high' }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ pins: [{ ...good, rank: null }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ pins: [{ ...good, noteId: '../x' }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ pins: [{ ...good, updatedAt: -1 }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ pins: [good, good] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ pins: 'x' }))).toBe('corrupt')
  })

  it('reads a backup made before schedules existed as one without them', () => {
    const { data: read } = unpackBackup(manifestWith({}))
    expect(read.schedules).toEqual([])
    expect(read.scheduleSubjects).toEqual([])
  })

  it('keeps the schedules and their subjects, and refuses broken ones', () => {
    const schedule = data.schedules[0]!
    const subject = data.scheduleSubjects[0]!
    const read = unpackBackup(manifestWith({ schedules: [schedule], scheduleSubjects: [subject] }))
    expect(read.data.schedules).toEqual([schedule])
    expect(read.data.scheduleSubjects).toEqual([subject])

    const bad = (changes: Record<string, unknown>) =>
      codeOf(
        manifestWith({ schedules: [schedule], scheduleSubjects: [{ ...subject, ...changes }] }),
      )
    expect(bad({ days: [] })).toBe('corrupt')
    expect(bad({ days: [0] })).toBe('corrupt')
    expect(bad({ days: [8] })).toBe('corrupt')
    expect(bad({ days: [1, 1] })).toBe('corrupt')
    expect(bad({ days: 'lunes' })).toBe('corrupt')
    expect(bad({ kind: 'exam' })).toBe('corrupt')
    expect(bad({ modality: 'hybrid' })).toBe('corrupt')
    expect(bad({ startMinutes: 480, endMinutes: null })).toBe('corrupt')
    expect(bad({ startMinutes: 600, endMinutes: 600 })).toBe('corrupt')
    expect(bad({ startMinutes: 600, endMinutes: 500 })).toBe('corrupt')
    expect(bad({ startMinutes: 1440, endMinutes: 1441 })).toBe('corrupt')
    expect(bad({ startMinutes: 1.5, endMinutes: 600 })).toBe('corrupt')
    expect(bad({ color: 'url(http://x)' })).toBe('corrupt')
    expect(bad({ color: 'blue' })).toBe('corrupt')
    expect(bad({ scheduleId: '../x' })).toBe('corrupt')
    expect(bad({ name: 5 })).toBe('corrupt')
    expect(bad({ updatedAt: -1 })).toBe('corrupt')
    expect(codeOf(manifestWith({ schedules: [schedule, schedule] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ schedules: [{ ...schedule, name: null }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ schedules: 'x' }))).toBe('corrupt')
    expect(codeOf(manifestWith({ scheduleSubjects: [subject, subject] }))).toBe('corrupt')
  })

  it('refuses a backup.json that is not JSON', () => {
    expect(codeOf(zipSync({ [BACKUP_FILE]: strToU8('{nope') }))).toBe('corrupt')
  })

  it('refuses records with the wrong shape, and keeps nothing of them', () => {
    const note = data.notes[0]
    expect(codeOf(manifestWith({ notes: [{ ...note, title: 5 }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ notes: [{ ...note, createdAt: -1 }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ notes: [{ ...note, deletedAt: 'x' }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ notes: 'no' }))).toBe('corrupt')
    expect(codeOf(manifestWith({ folders: [null] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ tags: [{ id: 't', name: 3 }] }))).toBe('corrupt')
  })

  it('refuses ids that could be used to reach other files', () => {
    const note = data.notes[0]
    expect(codeOf(manifestWith({ notes: [{ ...note, id: '../x' }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ notes: [{ ...note, id: 'a/b' }] }))).toBe('corrupt')
    expect(codeOf(manifestWith({ notes: [{ ...note, id: '' }] }))).toBe('corrupt')
  })

  it('refuses the same id twice', () => {
    expect(codeOf(manifestWith({ notes: [data.notes[0], data.notes[0]] }))).toBe('corrupt')
  })

  it('refuses a picture whose file is missing', () => {
    const meta = Object.fromEntries(
      Object.entries(data.images[0]).filter(([key]) => key !== 'bytes'),
    )
    expect(codeOf(manifestWith({ images: [meta] }))).toBe('corrupt')
  })

  it('refuses a backup that unpacks into more than it may', () => {
    // Zeros compress to almost nothing, which is how a zip bomb works: the size it says it will
    // have is checked against the limit before anything is unpacked.
    const bomb = zipSync({ [BACKUP_FILE]: new Uint8Array(200_000) }, { level: 9 })
    expect(bomb.length).toBeLessThan(2000)
    expect(codeOf(bomb, 100_000)).toBe('corrupt')
    expect(codeOf(pack(), 100_000)).toBe('no error')
  })

  it('keeps only the fields the app knows', () => {
    const { data: back } = unpackBackup(
      manifestWith({ notes: [{ ...data.notes[0], evil: '<script>', __proto__: { x: 1 } }] }),
    )
    expect(back.notes[0]).toEqual(data.notes[0])
  })
})

describe('backupFileName', () => {
  it('names the file with the date', () => {
    expect(backupFileName(new Date(2026, 11, 7, 12).getTime())).toBe(
      'justnotes-backup-2026-12-07.zip',
    )
  })
})
