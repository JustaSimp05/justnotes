import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addFolder } from '../folders/operations'
import type { FolderLockSnapshot } from '../lock/folderLockStore'
import { db } from '../notes/db'
import { addNote } from '../notes/operations'
import { listRestorePoints } from './operations'
import { DELETE_COPY_GAP_MS, isDue, makeAutomaticPoint, makeSafetyPoint } from './triggers'

beforeEach(async () => {
  vi.restoreAllMocks()
  await db.notes.clear()
  await db.folders.clear()
  await db.restorePoints.clear()
  await db.pending.clear()
})

const noLocks: FolderLockSnapshot = { locks: {}, unlocked: new Set() }
const HOUR = 60 * 60 * 1000
const on = { on: true, keep: 7, every: 'day' as const }

describe('isDue', () => {
  it('is always time when there was no point before', () => {
    expect(isDue('week', null, 5)).toBe(true)
  })

  it('is time at every opening when the user chose so', () => {
    expect(isDue('open', 1000, 1000)).toBe(true)
  })

  it('waits a day, or a week, since the last point', () => {
    expect(isDue('day', 0, 23 * HOUR)).toBe(false)
    expect(isDue('day', 0, 24 * HOUR)).toBe(true)
    expect(isDue('week', 0, 6 * 24 * HOUR)).toBe(false)
    expect(isDue('week', 0, 7 * 24 * HOUR)).toBe(true)
  })
})

describe('the automatic point', () => {
  it('is made when it is on and something is there', async () => {
    await addNote({ title: 'A' })
    expect(await makeAutomaticPoint(on, noLocks, 1000)).not.toBeNull()
    expect((await listRestorePoints())[0]?.reason).toBe('automatic')
  })

  it('is not made when the user turned them off', async () => {
    await addNote({ title: 'A' })
    expect(await makeAutomaticPoint({ ...on, on: false }, noLocks, 1000)).toBeNull()
    expect(await db.restorePoints.count()).toBe(0)
  })

  it('waits for the time the user chose, and then makes another if something changed', async () => {
    await addNote({ title: 'A' })
    await makeAutomaticPoint(on, noLocks, 0)
    await addNote({ title: 'B' })
    expect(await makeAutomaticPoint(on, noLocks, 2 * HOUR)).toBeNull()
    expect(await makeAutomaticPoint(on, noLocks, 25 * HOUR)).not.toBeNull()
    expect(await db.restorePoints.count()).toBe(2)
  })

  it('is made at every opening when the user chose so, but only if something changed', async () => {
    const often = { ...on, every: 'open' as const }
    await addNote({ title: 'A' })
    expect(await makeAutomaticPoint(often, noLocks, 1)).not.toBeNull()
    expect(await makeAutomaticPoint(often, noLocks, 2)).toBeNull()
    await addNote({ title: 'B' })
    expect(await makeAutomaticPoint(often, noLocks, 3)).not.toBeNull()
  })

  it('leaves out what is in a folder that is locked', async () => {
    const secret = await addFolder({ name: 'Secret' })
    await addNote({ title: 'Hidden', folderId: secret.id })
    await addNote({ title: 'Open' })
    const locked: FolderLockSnapshot = {
      locks: { [secret.id]: { salt: '', hash: '', iterations: 1, attempts: 0, lockedUntil: 0 } },
      unlocked: new Set(),
    } as unknown as FolderLockSnapshot
    await makeAutomaticPoint(on, locked, 1000)
    const [point] = await listRestorePoints()
    expect(point?.data.notes.map((note) => note.title)).toEqual(['Open'])
  })

  it('never throws, even when the point cannot be saved', async () => {
    await addNote({ title: 'A' })
    vi.spyOn(db.restorePoints, 'put').mockRejectedValue(new Error('disk full'))
    await expect(makeAutomaticPoint(on, noLocks, 1000)).resolves.toBeNull()
  })
})

describe('the safety point', () => {
  it('is made even when the automatic points are off, as there is no setting for it', async () => {
    await addNote({ title: 'A' })
    expect(await makeSafetyPoint('before-import', noLocks, 7, 1000)).not.toBeNull()
    expect((await listRestorePoints())[0]?.reason).toBe('before-import')
  })

  it('is not made again for a while when several things are deleted for good in a row', async () => {
    await addNote({ title: 'A' })
    expect(await makeSafetyPoint('before-delete', noLocks, 7, 1000)).not.toBeNull()
    expect(await makeSafetyPoint('before-delete', noLocks, 7, 2000)).toBeNull()
    expect(
      await makeSafetyPoint('before-delete', noLocks, 7, 1000 + DELETE_COPY_GAP_MS),
    ).not.toBeNull()
  })

  it('is made before every import', async () => {
    await addNote({ title: 'A' })
    await makeSafetyPoint('before-import', noLocks, 7, 1000)
    expect(await makeSafetyPoint('before-import', noLocks, 7, 2000)).not.toBeNull()
  })

  it('never throws, so the import or the deletion still goes on', async () => {
    await addNote({ title: 'A' })
    vi.spyOn(db.restorePoints, 'put').mockRejectedValue(new Error('disk full'))
    await expect(makeSafetyPoint('before-delete', noLocks, 7, 1000)).resolves.toBeNull()
  })
})
