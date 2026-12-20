import { describe, expect, it } from 'vitest'
import type { Note } from '../notes/types'
import {
  buildPoint,
  countsOf,
  dataStamp,
  isEmptyData,
  pointsToForget,
  SAFETY_POINTS_KEPT,
} from './point'
import type { RestorePointData } from './types'

function note(id: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    title: id,
    content: '',
    folderId: null,
    tagIds: [],
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...extra,
  }
}

function data(notes: Note[] = []): RestorePointData {
  return { notes, folders: [], tags: [], schedules: [], scheduleSubjects: [] }
}

describe('dataStamp', () => {
  it('stays the same while nothing changes', () => {
    expect(dataStamp(data([note('a')]))).toBe(dataStamp(data([note('a')])))
  })

  it('changes when a note is added, edited, deleted or brought back', () => {
    const before = dataStamp(data([note('a')]))
    expect(dataStamp(data([note('a'), note('b')]))).not.toBe(before)
    expect(dataStamp(data([note('a', { updatedAt: 5 })]))).not.toBe(before)
    const deleted = dataStamp(data([note('a', { updatedAt: 5, deletedAt: 9 })]))
    expect(deleted).not.toBe(before)
    expect(dataStamp(data([note('a', { updatedAt: 12, deletedAt: null })]))).not.toBe(deleted)
  })
})

describe('what a point says about itself', () => {
  it('counts only what is not deleted', () => {
    const counts = countsOf(data([note('a'), note('b', { deletedAt: 3 })]))
    expect(counts).toEqual({ notes: 1, folders: 0, tags: 0, schedules: 0, subjects: 0 })
  })

  it('knows when there is nothing at all', () => {
    expect(isEmptyData(data())).toBe(true)
    expect(isEmptyData(data([note('a', { deletedAt: 3 })]))).toBe(false)
  })

  it('builds a point with its stamp and counts', () => {
    const point = buildPoint(data([note('a')]), 'automatic', 100, 'p1')
    expect(point).toMatchObject({ id: 'p1', createdAt: 100, reason: 'automatic' })
    expect(point.stamp).toBe(dataStamp(point.data))
    expect(point.counts.notes).toBe(1)
  })
})

describe('pointsToForget', () => {
  const auto = (n: number) => ({ id: `a${n}`, createdAt: n, reason: 'automatic' as const })
  const safe = (n: number) => ({ id: `s${n}`, createdAt: n, reason: 'before-import' as const })

  it('keeps the newest automatic ones and forgets the older ones', () => {
    expect(pointsToForget([auto(1), auto(2), auto(3), auto(4)], 2).sort()).toEqual(['a1', 'a2'])
  })

  it('forgets nothing while there are not more than asked', () => {
    expect(pointsToForget([auto(1), auto(2)], 2)).toEqual([])
  })

  it('always keeps at least one automatic point', () => {
    expect(pointsToForget([auto(1), auto(2)], 0)).toEqual(['a1'])
  })

  it('keeps the safety copies apart, so a busy day does not push them out', () => {
    const points = [auto(1), auto(2), safe(3), safe(4), safe(5), safe(6), safe(7)]
    expect(pointsToForget(points, 2).sort()).toEqual(['s3', 's4'])
    expect(SAFETY_POINTS_KEPT).toBe(3)
  })
})
