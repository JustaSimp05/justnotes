import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../notes/db'
import {
  addSchedule,
  addSubject,
  deleteSchedule,
  deleteSubject,
  updateScheduleName,
  updateSubject,
} from './operations'
import { getSchedule, getSubject, listSchedules, listSubjects } from './storage'
import { SUBJECT_COLORS } from './subject'

beforeEach(async () => {
  await db.schedules.clear()
  await db.scheduleSubjects.clear()
  await db.notes.clear()
  await db.pending.clear()
})

async function schedule(name = 'Semester 1') {
  const result = await addSchedule(name)
  if (!result.ok) throw new Error('could not add the schedule')
  return result.schedule
}

describe('schedules', () => {
  it('adds a schedule with a clean name, and lists them oldest first', async () => {
    await addSchedule('  First  ', 100)
    await addSchedule('Second', 200)
    expect((await listSchedules()).map((item) => item.name)).toEqual(['First', 'Second'])
  })

  it('refuses a schedule without a name', async () => {
    expect(await addSchedule('   ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await db.schedules.count()).toBe(0)
  })

  it('renames a schedule, but not to an empty name or one that does not exist', async () => {
    const item = await schedule('Old')
    const renamed = await updateScheduleName(item.id, ' New ', 500)
    expect(renamed.ok && renamed.schedule).toMatchObject({ name: 'New', updatedAt: 500 })
    expect(await updateScheduleName(item.id, ' ')).toEqual({ ok: false, reason: 'empty-name' })
    expect(await updateScheduleName('missing', 'x')).toEqual({ ok: false, reason: 'not-found' })
    expect((await getSchedule(item.id))?.name).toBe('New')
  })

  it('deletes a schedule with its subjects, keeps them marked, and does not touch other schedules', async () => {
    const first = await schedule('First')
    const second = await schedule('Second')
    await addSubject(first.id, { name: 'Math', days: [1] }, 10)
    await addSubject(second.id, { name: 'Art', days: [2] }, 10)

    expect(await deleteSchedule(first.id, 900)).toBe(true)

    expect((await listSchedules()).map((item) => item.id)).toEqual([second.id])
    expect(await listSubjects(first.id)).toEqual([])
    expect((await listSubjects(second.id)).map((item) => item.name)).toEqual(['Art'])
    // Nothing is removed: it is only marked, to be able to sync it later.
    expect(await db.schedules.get(first.id)).toMatchObject({ deletedAt: 900, updatedAt: 900 })
    expect(await db.scheduleSubjects.where('scheduleId').equals(first.id).first()).toMatchObject({
      deletedAt: 900,
    })
    expect(await deleteSchedule(first.id)).toBe(false)
  })

  it('does not touch the notes', async () => {
    await db.notes.put({
      id: 'n',
      title: 'Note',
      content: '',
      folderId: null,
      tagIds: [],
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    const item = await schedule()
    await addSubject(item.id, { name: 'Math', days: [1] })
    await deleteSchedule(item.id)
    expect(await db.notes.count()).toBe(1)
    // Only schedules and their subjects are waiting to be sent, never a note.
    const kinds = (await db.pending.toArray()).map((change) => change.kind)
    expect(kinds.every((kind) => kind === 'schedule' || kind === 'scheduleSubject')).toBe(true)
  })
})

describe('subjects', () => {
  it('adds a subject with only a name and a day, and gives it a color', async () => {
    const item = await schedule()
    const result = await addSubject(item.id, { name: 'Psychology', days: [1, 3] }, 50)
    expect(result.ok && result.subject).toMatchObject({
      scheduleId: item.id,
      name: 'Psychology',
      days: [1, 3],
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
      color: SUBJECT_COLORS[0],
      createdAt: 50,
      deletedAt: null,
    })
  })

  it('gives each new subject the next color', async () => {
    const item = await schedule()
    const a = await addSubject(item.id, { name: 'A', days: [1] })
    const b = await addSubject(item.id, { name: 'B', days: [2] })
    expect([a.ok && a.subject.color, b.ok && b.subject.color]).toEqual([
      SUBJECT_COLORS[0],
      SUBJECT_COLORS[1],
    ])
  })

  it('keeps everything that was filled in', async () => {
    const item = await schedule()
    const result = await addSubject(item.id, {
      name: 'Lab',
      days: [2, 4],
      kind: 'lab',
      modality: 'in-person',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-201',
      teacher: 'Juan',
      color: '#16a34a',
    })
    expect(result.ok && result.subject).toMatchObject({
      kind: 'lab',
      modality: 'in-person',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-201',
      teacher: 'Juan',
      color: '#16a34a',
    })
  })

  it('says what is wrong and saves nothing', async () => {
    const item = await schedule()
    expect(await addSubject(item.id, { name: '', days: [1] })).toEqual({
      ok: false,
      reason: 'empty-name',
    })
    expect(await addSubject(item.id, { name: 'A', days: [] })).toEqual({
      ok: false,
      reason: 'no-days',
    })
    expect(await addSubject(item.id, { name: 'A', days: [1], startMinutes: 480 })).toEqual({
      ok: false,
      reason: 'incomplete-time',
    })
    expect(await addSubject('missing', { name: 'A', days: [1] })).toEqual({
      ok: false,
      reason: 'not-found',
    })
    expect(await db.scheduleSubjects.count()).toBe(0)
  })

  it('allows several subjects on one day when their hours do not overlap', async () => {
    const item = await schedule()
    const morning = await addSubject(item.id, {
      name: 'Morning',
      days: [1],
      startMinutes: 480,
      endMinutes: 600,
    })
    const next = await addSubject(item.id, {
      name: 'Next',
      days: [1],
      startMinutes: 600,
      endMinutes: 720,
    })
    const noHours = await addSubject(item.id, { name: 'No hours', days: [1] })
    expect([morning.ok, next.ok, noHours.ok]).toEqual([true, true, true])
    expect(await listSubjects(item.id)).toHaveLength(3)
  })

  it('does not allow a subject at the same time as another one, and says which one and on what day', async () => {
    const item = await schedule()
    const math = await addSubject(item.id, {
      name: 'Math',
      days: [1, 3],
      startMinutes: 480,
      endMinutes: 600,
    })
    if (!math.ok) throw new Error('setup')

    const result = await addSubject(item.id, {
      name: 'Art',
      days: [3, 4],
      startMinutes: 570,
      endMinutes: 660,
    })

    expect(result).toEqual({
      ok: false,
      reason: 'clash',
      clashes: [{ subject: math.subject, day: 3 }],
    })
    expect(await listSubjects(item.id)).toHaveLength(1)
  })

  it('lets two different schedules use the same hours', async () => {
    const first = await schedule('First')
    const second = await schedule('Second')
    const input = { name: 'Math', days: [1], startMinutes: 480, endMinutes: 600 }
    expect((await addSubject(first.id, input)).ok).toBe(true)
    expect((await addSubject(second.id, input)).ok).toBe(true)
  })

  it('lets a subject that was deleted free its hours', async () => {
    const item = await schedule()
    const input = { name: 'Math', days: [1], startMinutes: 480, endMinutes: 600 }
    const first = await addSubject(item.id, input)
    if (!first.ok) throw new Error('setup')
    await deleteSubject(first.subject.id)
    expect((await addSubject(item.id, { ...input, name: 'Art' })).ok).toBe(true)
  })

  it('changes a subject without clashing with itself, and keeps its color unless another is given', async () => {
    const item = await schedule()
    const added = await addSubject(item.id, {
      name: 'Math',
      days: [1],
      startMinutes: 480,
      endMinutes: 600,
    })
    if (!added.ok) throw new Error('setup')

    const moved = await updateSubject(
      added.subject.id,
      { name: 'Math II', days: [1, 2], startMinutes: 540, endMinutes: 660, room: 'B-1' },
      900,
    )
    expect(moved.ok && moved.subject).toMatchObject({
      name: 'Math II',
      days: [1, 2],
      startMinutes: 540,
      room: 'B-1',
      color: added.subject.color,
      createdAt: added.subject.createdAt,
      updatedAt: 900,
    })

    const recolored = await updateSubject(added.subject.id, {
      name: 'Math II',
      days: [1, 2],
      color: '#db2777',
    })
    expect(recolored.ok && recolored.subject.color).toBe('#db2777')
  })

  it('does not change a subject into one that clashes, and leaves it as it was', async () => {
    const item = await schedule()
    const a = await addSubject(item.id, {
      name: 'A',
      days: [1],
      startMinutes: 480,
      endMinutes: 600,
    })
    const b = await addSubject(item.id, {
      name: 'B',
      days: [1],
      startMinutes: 600,
      endMinutes: 700,
    })
    if (!a.ok || !b.ok) throw new Error('setup')

    const result = await updateSubject(b.subject.id, {
      name: 'B',
      days: [1],
      startMinutes: 540,
      endMinutes: 650,
    })

    expect(result).toEqual({
      ok: false,
      reason: 'clash',
      clashes: [{ subject: a.subject, day: 1 }],
    })
    expect(await getSubject(b.subject.id)).toEqual(b.subject)
  })

  it('does not change a subject that does not exist or was deleted', async () => {
    const item = await schedule()
    const added = await addSubject(item.id, { name: 'A', days: [1] })
    if (!added.ok) throw new Error('setup')
    expect(await updateSubject('missing', { name: 'x', days: [1] })).toEqual({
      ok: false,
      reason: 'not-found',
    })
    await deleteSubject(added.subject.id)
    expect(await updateSubject(added.subject.id, { name: 'x', days: [1] })).toEqual({
      ok: false,
      reason: 'not-found',
    })
  })

  it('deletes a subject by marking it, once', async () => {
    const item = await schedule()
    const added = await addSubject(item.id, { name: 'A', days: [1] })
    if (!added.ok) throw new Error('setup')
    expect(await deleteSubject(added.subject.id, 700)).toBe(true)
    expect(await listSubjects(item.id)).toEqual([])
    expect(await db.scheduleSubjects.get(added.subject.id)).toMatchObject({ deletedAt: 700 })
    expect(await deleteSubject(added.subject.id)).toBe(false)
  })

  it('does not add a subject to a schedule that was deleted', async () => {
    const item = await schedule()
    await deleteSchedule(item.id)
    expect(await addSubject(item.id, { name: 'A', days: [1] })).toEqual({
      ok: false,
      reason: 'not-found',
    })
  })
})

describe('the list of changes to send', () => {
  const waiting = async () =>
    (await db.pending.toArray()).map((change) => `${change.kind}:${change.id}`).sort()

  it('writes down a schedule that is added and renamed, once', async () => {
    const item = await schedule()
    expect(await waiting()).toEqual([`schedule:${item.id}`])
    await updateScheduleName(item.id, 'Renamed')
    expect(await waiting()).toEqual([`schedule:${item.id}`])
    expect((await db.pending.get(['schedule', item.id]))?.version).toBe(2)
  })

  it('writes down a subject that is added, changed and deleted', async () => {
    const item = await schedule()
    const added = await addSubject(item.id, { name: 'Math', days: [1] })
    if (!added.ok) throw new Error('setup')
    const key = `scheduleSubject:${added.subject.id}`
    expect(await waiting()).toContain(key)
    const before = (await db.pending.get(['scheduleSubject', added.subject.id]))?.version ?? 0
    await updateSubject(added.subject.id, { name: 'Maths', days: [1, 2] })
    await deleteSubject(added.subject.id)
    expect((await db.pending.get(['scheduleSubject', added.subject.id]))?.version).toBe(before + 2)
  })

  it('writes down a schedule together with all its subjects when it is deleted', async () => {
    const item = await schedule()
    const a = await addSubject(item.id, { name: 'A', days: [1] })
    const b = await addSubject(item.id, { name: 'B', days: [2] })
    if (!a.ok || !b.ok) throw new Error('setup')
    await db.pending.clear()
    await deleteSchedule(item.id)
    expect(await waiting()).toEqual(
      [
        `schedule:${item.id}`,
        `scheduleSubject:${a.subject.id}`,
        `scheduleSubject:${b.subject.id}`,
      ].sort(),
    )
  })

  it('writes nothing down when the change is refused', async () => {
    const item = await schedule()
    await db.pending.clear()
    expect((await addSubject(item.id, { name: '', days: [1] })).ok).toBe(false)
    await addSubject(item.id, { name: 'A', days: [1], startMinutes: 480, endMinutes: 600 })
    await db.pending.clear()
    expect(
      (await addSubject(item.id, { name: 'B', days: [1], startMinutes: 540, endMinutes: 660 })).ok,
    ).toBe(false)
    expect((await updateScheduleName(item.id, '   ')).ok).toBe(false)
    expect(await waiting()).toEqual([])
  })
})
