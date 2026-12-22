import { describe, expect, it } from 'vitest'
import type { Folder } from '../folders/types'
import type { Note } from '../notes/types'
import type { Schedule, ScheduleSubject } from '../schedules/types'
import type { Tag } from '../tags/types'
import { buildPoint } from './point'
import { planRestore } from './restore'
import type { LocalSnapshot } from './restore'
import type { RestorePointData } from './types'

function note(id: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    title: id,
    content: 'text',
    folderId: null,
    tagIds: [],
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...extra,
  }
}
function folder(id: string, extra: Partial<Folder> = {}): Folder {
  return { id, name: id, parentId: null, createdAt: 1, updatedAt: 1, deletedAt: null, ...extra }
}
function tag(id: string, extra: Partial<Tag> = {}): Tag {
  return { id, name: id, createdAt: 1, updatedAt: 1, deletedAt: null, ...extra }
}
function schedule(id: string, extra: Partial<Schedule> = {}): Schedule {
  return { id, name: id, createdAt: 1, updatedAt: 1, deletedAt: null, ...extra }
}
function subject(id: string, scheduleId: string, extra: Partial<ScheduleSubject> = {}) {
  const base: ScheduleSubject = {
    id,
    scheduleId,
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
  }
  return { ...base, ...extra }
}

const empty: LocalSnapshot = {
  notes: [],
  folders: [],
  tags: [],
  schedules: [],
  scheduleSubjects: [],
}

function plan(local: Partial<LocalSnapshot>, wanted: Partial<RestorePointData>) {
  let counter = 0
  return planRestore(
    { ...empty, ...local },
    buildPoint({ ...empty, ...wanted }, 'automatic', 500, 'p'),
    {
      now: 1000,
      newId: () => `new${(counter += 1)}`,
      copyTitle: (title, madeAt) => `${title} (copy ${madeAt})`,
    },
  )
}

describe('notes', () => {
  it('leaves alone a note that is the same', () => {
    const result = plan({ notes: [note('a')] }, { notes: [note('a')] })
    expect(result.addNotes).toEqual([])
    expect(result.reviveNotes).toEqual([])
  })

  it('takes a note out of the trash', () => {
    const result = plan({ notes: [note('a', { deletedAt: 9 })] }, { notes: [note('a')] })
    expect(result.reviveNotes).toEqual(['a'])
    expect(result.summary.notesBack).toBe(1)
  })

  it('brings back a note that is gone as a new note, with the text it had', () => {
    const result = plan({}, { notes: [note('a', { title: 'Lost', content: 'words' })] })
    expect(result.addNotes).toEqual([
      expect.objectContaining({ id: 'new1', title: 'Lost', content: 'words', updatedAt: 1000 }),
    ])
    expect(result.summary.notesBack).toBe(1)
  })

  it('does not replace a note that was edited: the old version is added next to it', () => {
    const result = plan(
      { notes: [note('a', { title: 'Now', content: 'new text' })] },
      { notes: [note('a', { title: 'Then', content: 'old text' })] },
    )
    expect(result.addNotes).toEqual([
      expect.objectContaining({ id: 'new1', title: 'Then (copy 500)', content: 'old text' }),
    ])
    expect(result.summary.notesCopied).toBe(1)
    expect(result.reviveNotes).toEqual([])
  })

  it('ignores a note that was in the trash when the point was made', () => {
    const result = plan({}, { notes: [note('a', { deletedAt: 3 })] })
    expect(result.addNotes).toEqual([])
    expect(result.summary.notesBack).toBe(0)
  })

  it('puts a recovered note in the top level when its folder is gone, and drops lost tags', () => {
    const result = plan(
      { tags: [tag('t1')] },
      { notes: [note('a', { folderId: 'missing', tagIds: ['t1', 'nope'] })], tags: [tag('t1')] },
    )
    expect(result.addNotes[0]).toMatchObject({ folderId: null, tagIds: ['t1'] })
  })

  it('keeps the folder and the tags of a recovered note when they exist', () => {
    const result = plan(
      { folders: [folder('f')], tags: [tag('t')] },
      { notes: [note('a', { folderId: 'f', tagIds: ['t'] })] },
    )
    expect(result.addNotes[0]).toMatchObject({ folderId: 'f', tagIds: ['t'] })
  })
})

describe('folders, tags and schedules', () => {
  it('brings back what was deleted, not deleted any more and as it is now', () => {
    const result = plan(
      {
        folders: [folder('f', { name: 'Renamed', deletedAt: 9 })],
        tags: [tag('t', { deletedAt: 9 })],
        schedules: [schedule('s', { deletedAt: 9 })],
        scheduleSubjects: [subject('x', 's', { deletedAt: 9 })],
      },
      {
        folders: [folder('f', { name: 'Old name' })],
        tags: [tag('t')],
        schedules: [schedule('s')],
        scheduleSubjects: [subject('x', 's')],
      },
    )
    expect(result.putFolders).toEqual([
      expect.objectContaining({ id: 'f', name: 'Renamed', deletedAt: null, updatedAt: 1000 }),
    ])
    expect(result.putTags[0]).toMatchObject({ id: 't', deletedAt: null })
    expect(result.putSchedules[0]).toMatchObject({ id: 's', deletedAt: null })
    expect(result.putSubjects[0]).toMatchObject({ id: 'x', deletedAt: null })
  })

  it('does not touch what is there and alive, even if it changed', () => {
    const result = plan(
      { folders: [folder('f', { name: 'Now' })], schedules: [schedule('s', { name: 'Now' })] },
      { folders: [folder('f', { name: 'Then' })], schedules: [schedule('s', { name: 'Then' })] },
    )
    expect(result.putFolders).toEqual([])
    expect(result.putSchedules).toEqual([])
  })

  it('does not bring back what was deleted when the point was made', () => {
    const result = plan({}, { folders: [folder('f', { deletedAt: 3 })] })
    expect(result.putFolders).toEqual([])
  })

  it('sends a folder to the top level when its parent is not coming back', () => {
    const result = plan({}, { folders: [folder('child', { parentId: 'gone' })] })
    expect(result.putFolders[0]?.parentId).toBeNull()
  })

  it('keeps the parent of a folder that comes back along with it', () => {
    const result = plan(
      {},
      { folders: [folder('parent'), folder('child', { parentId: 'parent' })] },
    )
    expect(result.putFolders.find((item) => item.id === 'child')?.parentId).toBe('parent')
  })

  it('leaves out the subjects of a schedule that is not alive', () => {
    const result = plan(
      { schedules: [schedule('s', { deletedAt: 9 })] },
      { schedules: [], scheduleSubjects: [subject('x', 's'), subject('y', 'other')] },
    )
    expect(result.putSubjects).toEqual([])
  })
})

describe('the subject of a restored note', () => {
  it('goes with a note that comes back under a new id', () => {
    const note = {
      id: 'gone',
      title: 'Limits',
      content: 'text',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const link = { noteId: 'gone', subjectId: 'math', updatedAt: 1, deletedAt: null }
    const empty = { folders: [], tags: [], schedules: [], scheduleSubjects: [] }
    const data = { ...empty, notes: [note], noteSubjects: [link] }

    const plan = planRestore(
      { ...empty, notes: [] },
      {
        id: 'p',
        createdAt: 1,
        reason: 'automatic',
        stamp: '',
        counts: { notes: 1, folders: 0, tags: 0, schedules: 0, subjects: 0 },
        data,
      },
      { now: 9, newId: () => 'new', copyTitle: (title) => title },
    )

    expect(plan.putNoteSubjects).toEqual([{ ...link, noteId: 'new', updatedAt: 9 }])
  })
})
