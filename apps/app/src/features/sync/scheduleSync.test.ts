import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createFakeRemote } from '../../test/fakeRemote'
import { db } from '../notes/db'
import {
  addSchedule,
  addSubject,
  deleteSchedule,
  deleteSubject,
  updateScheduleName,
  updateSubject,
} from '../schedules/operations'
import type { ScheduleSubject } from '../schedules/types'
import { linkAccount, queueExistingSchedules, SCHEDULES_CURSOR_KEY } from './link'
import { listPending } from './pending'
import { pullChanges } from './pull'
import { pushPending } from './push'
import { RemoteError } from './remote'
import {
  parseScheduleRow,
  parseScheduleSubjectRow,
  toScheduleRow,
  toScheduleSubjectRow,
} from './rows'
import type { ScheduleSubjectUpload, ScheduleUpload } from './rows'

const device = { id: 'device-1', name: 'Windows' }
const other = { id: 'device-2', name: 'Android' }

async function wipe() {
  await Promise.all([
    db.notes.clear(),
    db.folders.clear(),
    db.schedules.clear(),
    db.scheduleSubjects.clear(),
    db.pending.clear(),
    db.serverRevisions.clear(),
    db.syncState.clear(),
  ])
}

beforeEach(wipe)

const scheduleRow = (id: string, name: string, updatedAt = 2000): ScheduleUpload =>
  toScheduleRow({ id, name, createdAt: 1000, updatedAt, deletedAt: null }, other)

function subjectRow(
  id: string,
  scheduleId: string,
  over: Partial<ScheduleSubject> = {},
): ScheduleSubjectUpload {
  return toScheduleSubjectRow(
    {
      id,
      scheduleId,
      name: 'Math',
      days: [1, 3],
      kind: 'class',
      modality: 'virtual',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-1',
      teacher: 'Ruiz',
      color: '#2563eb',
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
      ...over,
    },
    other,
  )
}

// What a device does to become "another device": it forgets what it had, keeps the account.
async function becomeAnotherDevice() {
  await wipe()
}

describe('the rows of schedules', () => {
  it('turns a schedule and a subject into rows and back, losing nothing', () => {
    const row = subjectRow('u1', 's1')
    const parsed = parseScheduleSubjectRow({ ...row, revision: 3, change_seq: 9 })
    expect(parsed?.subject).toEqual({
      id: 'u1',
      scheduleId: 's1',
      name: 'Math',
      days: [1, 3],
      kind: 'class',
      modality: 'virtual',
      startMinutes: 480,
      endMinutes: 600,
      room: 'A-1',
      teacher: 'Ruiz',
      color: '#2563eb',
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    })
    expect(parsed?.meta).toEqual({ revision: 3, changeSeq: 9 })
    const schedule = parseScheduleRow({
      ...scheduleRow('s1', 'Semester'),
      revision: 1,
      change_seq: 2,
    })
    expect(schedule?.schedule).toEqual({
      id: 's1',
      name: 'Semester',
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    })
  })

  it('keeps a subject with no hours and no options', () => {
    const row = subjectRow('u1', 's1', {
      kind: null,
      modality: null,
      startMinutes: null,
      endMinutes: null,
      room: '',
      teacher: '',
    })
    const parsed = parseScheduleSubjectRow({ ...row, revision: 1, change_seq: 1 })
    expect(parsed?.subject).toMatchObject({ kind: null, startMinutes: null, endMinutes: null })
  })

  it('leaves out rows that are not valid, instead of trusting them', () => {
    const good = { ...subjectRow('u1', 's1'), revision: 1, change_seq: 1 }
    expect(parseScheduleSubjectRow(good)).not.toBeNull()
    const bad: unknown[] = [
      { ...good, days: [] },
      { ...good, days: [0] },
      { ...good, days: [8] },
      { ...good, days: [1, 1] },
      { ...good, days: 'lunes' },
      { ...good, days: ['1'] },
      { ...good, kind: 'exam' },
      { ...good, modality: 'hybrid' },
      { ...good, start_minutes: 480, end_minutes: null },
      { ...good, start_minutes: 600, end_minutes: 600 },
      { ...good, start_minutes: 1440, end_minutes: 1500 },
      { ...good, color: 'red' },
      { ...good, color: 'url(x)' },
      { ...good, name: null },
      { ...good, revision: undefined },
      null,
      'x',
    ]
    for (const row of bad) expect(parseScheduleSubjectRow(row)).toBeNull()
    expect(
      parseScheduleRow({ ...scheduleRow('s', 'n'), name: 5, revision: 1, change_seq: 1 }),
    ).toBeNull()
    expect(parseScheduleRow({ ...scheduleRow('s', 'n') })).toBeNull()
  })
})

describe('sending schedules', () => {
  it('sends a schedule and its subjects, and forgets them once the server has them', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Semester 1')
    if (!created.ok) throw new Error('setup')
    const subject = await addSubject(created.schedule.id, {
      name: 'Math',
      days: [1, 3, 5],
      startMinutes: 480,
      endMinutes: 600,
      teacher: 'Ruiz',
    })
    if (!subject.ok) throw new Error('setup')

    const summary = await pushPending(server.remote, device)

    expect(summary).toEqual({ saved: 2, conflicts: 0, stopped: null })
    expect(server.schedules.get(created.schedule.id)).toMatchObject({
      name: 'Semester 1',
      device_id: 'device-1',
    })
    expect(server.scheduleSubjects.get(subject.subject.id)).toMatchObject({
      schedule_id: created.schedule.id,
      name: 'Math',
      days: [1, 3, 5],
      start_minutes: 480,
      teacher: 'Ruiz',
    })
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['schedule', created.schedule.id])).toMatchObject({
      revision: 1,
    })
    expect(await db.serverRevisions.get(['scheduleSubject', subject.subject.id])).toMatchObject({
      revision: 1,
    })
  })

  it('sends a rename, a change of a subject and a deletion, each on top of the last', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Old', 100)
    if (!created.ok) throw new Error('setup')
    const id = created.schedule.id
    const subject = await addSubject(id, { name: 'Math', days: [1] }, 100)
    if (!subject.ok) throw new Error('setup')
    await pushPending(server.remote, device)

    await updateScheduleName(id, 'New', 200)
    await updateSubject(subject.subject.id, { name: 'Maths', days: [1, 2] }, 200)
    await pushPending(server.remote, device)
    expect(server.schedules.get(id)).toMatchObject({ name: 'New', revision: 2 })
    expect(server.scheduleSubjects.get(subject.subject.id)).toMatchObject({
      name: 'Maths',
      days: [1, 2],
    })

    await deleteSubject(subject.subject.id, 300)
    await deleteSchedule(id, 400)
    await pushPending(server.remote, device)
    expect(server.scheduleSubjects.get(subject.subject.id)?.deleted_at).not.toBeNull()
    expect(server.schedules.get(id)?.deleted_at).toBe(400)
    expect(await listPending()).toEqual([])
  })

  it('keeps them waiting, and loses nothing, while the server is not updated yet', async () => {
    const server = createFakeRemote()
    server.state.withoutSchedules = true
    const created = await addSchedule('Semester')
    if (!created.ok) throw new Error('setup')
    await addSubject(created.schedule.id, { name: 'Math', days: [1] })

    const summary = await pushPending(server.remote, device)

    // Not an error of the round: the rest of the sync goes on.
    expect(summary).toMatchObject({ saved: 0, stopped: null })
    expect(await listPending()).toHaveLength(2)
    expect(await db.schedules.count()).toBe(1)
    expect(await db.scheduleSubjects.count()).toBe(1)

    // Once the server is updated, they go.
    server.state.withoutSchedules = false
    expect(await pushPending(server.remote, device)).toMatchObject({ saved: 2, stopped: null })
    expect(await listPending()).toEqual([])
  })

  it('keeps them waiting when the connection is lost', async () => {
    const server = createFakeRemote()
    await addSchedule('Semester')
    server.state.failWith = new RemoteError('offline', 'no network')
    expect((await pushPending(server.remote, device)).stopped).toBe('offline')
    expect(await listPending()).toHaveLength(1)
  })

  it('follows a more recent version of the server instead of overwriting it', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Mine', 100)
    if (!created.ok) throw new Error('setup')
    server.writeSchedule({ ...scheduleRow(created.schedule.id, 'Theirs', 500) })

    await pushPending(server.remote, device)

    expect(server.schedules.get(created.schedule.id)?.name).toBe('Theirs')
    expect((await db.schedules.get(created.schedule.id))?.name).toBe('Theirs')
    expect(await listPending()).toEqual([])
  })

  it('drops the entry of a subject that is not on the device any more', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Semester')
    if (!created.ok) throw new Error('setup')
    const subject = await addSubject(created.schedule.id, { name: 'Math', days: [1] })
    if (!subject.ok) throw new Error('setup')
    await db.scheduleSubjects.delete(subject.subject.id)
    const summary = await pushPending(server.remote, device)
    expect(summary).toMatchObject({ saved: 1, stopped: null })
    expect(await listPending()).toEqual([])
  })
})

describe('receiving schedules', () => {
  it('saves what is new in the account, without sending it back', async () => {
    const server = createFakeRemote()
    server.writeSchedule(scheduleRow('s1', 'From the account'))
    server.writeScheduleSubject(subjectRow('u1', 's1'))

    const summary = await pullChanges(server.remote)

    expect(summary).toEqual({ applied: 2, conflicts: 0, stopped: null })
    expect(await db.schedules.get('s1')).toMatchObject({ name: 'From the account' })
    expect(await db.scheduleSubjects.get('u1')).toMatchObject({
      scheduleId: 's1',
      days: [1, 3],
      teacher: 'Ruiz',
    })
    expect(await listPending()).toEqual([])
    expect(await db.serverRevisions.get(['schedule', 's1'])).toMatchObject({ revision: 1 })
  })

  it('brings a new name, new days, and a deletion', async () => {
    const server = createFakeRemote()
    server.writeSchedule(scheduleRow('s1', 'First'))
    server.writeScheduleSubject(subjectRow('u1', 's1'))
    await pullChanges(server.remote)

    server.writeSchedule(scheduleRow('s1', 'Second', 3000))
    server.writeScheduleSubject(subjectRow('u1', 's1', { days: [2], updatedAt: 3000 }))
    await pullChanges(server.remote)
    expect((await db.schedules.get('s1'))?.name).toBe('Second')
    expect((await db.scheduleSubjects.get('u1'))?.days).toEqual([2])

    server.writeScheduleSubject(subjectRow('u1', 's1', { deletedAt: 4000, updatedAt: 4000 }))
    await pullChanges(server.remote)
    expect((await db.scheduleSubjects.get('u1'))?.deletedAt).toBe(4000)
  })

  it('keeps a change of this device that is more recent and waits to be sent', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Mine', 9000)
    if (!created.ok) throw new Error('setup')
    server.writeSchedule(scheduleRow(created.schedule.id, 'Theirs', 5000))

    await pullChanges(server.remote)

    expect((await db.schedules.get(created.schedule.id))?.name).toBe('Mine')
    expect(await listPending()).toHaveLength(1)
  })

  it('takes the version of the server when it is more recent than the one waiting here', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Mine', 1000)
    if (!created.ok) throw new Error('setup')
    server.writeSchedule(scheduleRow(created.schedule.id, 'Theirs', 5000))
    await pullChanges(server.remote)
    expect((await db.schedules.get(created.schedule.id))?.name).toBe('Theirs')
    expect(await listPending()).toEqual([])
  })

  it('is not an error of the round when the server is not updated yet', async () => {
    const server = createFakeRemote()
    server.state.withoutSchedules = true
    expect(await pullChanges(server.remote)).toEqual({ applied: 0, conflicts: 0, stopped: null })
  })

  it('goes on from where it got to, and a repeat changes nothing', async () => {
    const server = createFakeRemote()
    server.writeSchedule(scheduleRow('s1', 'One'))
    await pullChanges(server.remote)
    expect((await db.syncState.get(SCHEDULES_CURSOR_KEY))?.value).toBe('1')
    const again = await pullChanges(server.remote)
    expect(again.applied).toBe(0)
  })
})

describe('linking an account', () => {
  it('writes down every schedule and subject, deleted ones too', async () => {
    const live = await addSchedule('Live')
    const gone = await addSchedule('Gone')
    if (!live.ok || !gone.ok) throw new Error('setup')
    await addSubject(live.schedule.id, { name: 'Math', days: [1] })
    await deleteSchedule(gone.schedule.id)
    await db.pending.clear()

    await linkAccount('someone@example.com', 5000)

    const kinds = (await listPending()).map((change) => change.kind).sort()
    expect(kinds).toEqual(['schedule', 'schedule', 'scheduleSubject'])
  })

  it('writes down the schedules of a device that was linked before, only once', async () => {
    await linkAccount('someone@example.com', 1)
    // Made before schedules could sync: they are here, and nothing is waiting.
    await db.schedules.put({ id: 'old', name: 'Old', createdAt: 1, updatedAt: 1, deletedAt: null })
    await db.scheduleSubjects.put({
      id: 'old-subject',
      scheduleId: 'old',
      name: 'Math',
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
    })
    await db.syncState.delete('schedulesQueued')
    await db.pending.clear()

    await queueExistingSchedules(10)
    expect((await listPending()).map((change) => `${change.kind}:${change.id}`).sort()).toEqual([
      'schedule:old',
      'scheduleSubject:old-subject',
    ])

    // A second time does not write them down again, even after they were sent.
    await db.pending.clear()
    await queueExistingSchedules(20)
    expect(await listPending()).toEqual([])
  })

  it('does not write down again a change that is already waiting', async () => {
    const created = await addSchedule('Waiting', 100)
    if (!created.ok) throw new Error('setup')
    await db.syncState.delete('schedulesQueued')
    await queueExistingSchedules(500)
    const waiting = await db.pending.get(['schedule', created.schedule.id])
    expect(waiting).toMatchObject({ version: 1, queuedAt: 100 })
  })
})

describe('two devices', () => {
  it('a schedule made on one device arrives complete on the other, and edits go back', async () => {
    const server = createFakeRemote()

    // Device one makes a schedule and sends it.
    const created = await addSchedule('Semester 1', 100)
    if (!created.ok) throw new Error('setup')
    const id = created.schedule.id
    const added = await addSubject(
      id,
      { name: 'Chemistry', days: [2, 4], startMinutes: 540, endMinutes: 720, room: 'Lab 3' },
      100,
    )
    if (!added.ok) throw new Error('setup')
    await pushPending(server.remote, device)

    // Device two has nothing and pulls.
    await becomeAnotherDevice()
    await pullChanges(server.remote)
    expect(await db.schedules.get(id)).toMatchObject({ name: 'Semester 1' })
    expect(await db.scheduleSubjects.get(added.subject.id)).toEqual(added.subject)

    // Device two edits and sends.
    await updateSubject(added.subject.id, { name: 'Organic chemistry', days: [2, 4, 6] }, 200)
    await pushPending(server.remote, other)

    // Device one pulls and sees the edit.
    await becomeAnotherDevice()
    await pullChanges(server.remote)
    expect((await db.scheduleSubjects.get(added.subject.id))?.name).toBe('Organic chemistry')
    expect((await db.scheduleSubjects.get(added.subject.id))?.days).toEqual([2, 4, 6])
  })

  it('a schedule deleted on one device is gone from the lists of the other', async () => {
    const server = createFakeRemote()
    const created = await addSchedule('Gone soon', 100)
    if (!created.ok) throw new Error('setup')
    await addSubject(created.schedule.id, { name: 'Math', days: [1] }, 100)
    await pushPending(server.remote, device)
    await becomeAnotherDevice()
    await pullChanges(server.remote)

    await deleteSchedule(created.schedule.id, 300)
    await pushPending(server.remote, other)
    await becomeAnotherDevice()
    await pullChanges(server.remote)
    expect((await db.schedules.get(created.schedule.id))?.deletedAt).toBe(300)
    const subjects = await db.scheduleSubjects.toArray()
    expect(subjects.every((subject) => subject.deletedAt === 300)).toBe(true)
  })
})
