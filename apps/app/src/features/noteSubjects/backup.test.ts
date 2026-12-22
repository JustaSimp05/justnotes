import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { packBackup, unpackBackup } from '../backup/format'
import { planMerge } from '../backup/merge'
import { readBackupData, readLocalState, writeMerge } from '../backup/storage'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { listPending } from '../sync/pending'
import { listNoteSubjects } from './storage'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('the subject of a note in a backup', () => {
  it('is saved in the file and comes back with its note', async () => {
    const note = await addNote({ title: 'Limits' })
    await db.noteSubjects.put({ noteId: note.id, subjectId: 'math', updatedAt: 5, deletedAt: null })
    const { data } = await readBackupData(new Set())
    const bytes = packBackup(data, { now: 10, appVersion: 'x' })
    await Promise.all(db.tables.map((table) => table.clear()))

    const restored = unpackBackup(bytes).data
    const plan = planMerge(await readLocalState(restored), restored)
    await writeMerge(plan, 20)

    expect(await listNoteSubjects()).toMatchObject([{ noteId: note.id, subjectId: 'math' }])
    expect((await listPending()).map((change) => change.kind)).toContain('noteSubject')
  })
})
