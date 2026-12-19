import { describe, expect, it } from 'vitest'
import {
  HOUR_HEIGHT,
  MIN_BLOCK_HEIGHT,
  blockBox,
  blockLines,
  formatMinutes,
  groupByDay,
  hourRange,
  weekdayName,
  weekdayOf,
} from './calendarLayout'
import type { ScheduleSubject } from './types'

function subject(overrides: Partial<ScheduleSubject> = {}): ScheduleSubject {
  return {
    id: 'a',
    scheduleId: 's',
    name: 'Math',
    days: [1],
    kind: null,
    modality: null,
    startMinutes: 480,
    endMinutes: 600,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...overrides,
  }
}

describe('hourRange', () => {
  it('is from 7 to 21 when there is nothing else', () => {
    expect(hourRange([])).toEqual({ first: 7, last: 21 })
    expect(hourRange([subject({ startMinutes: 540, endMinutes: 660 })])).toEqual({
      first: 7,
      last: 21,
    })
  })

  it('grows to hold a subject that starts earlier or ends later', () => {
    expect(hourRange([subject({ startMinutes: 330, endMinutes: 400 })])).toEqual({
      first: 5,
      last: 21,
    })
    expect(hourRange([subject({ startMinutes: 1200, endMinutes: 1330 })])).toEqual({
      first: 7,
      last: 23,
    })
    expect(hourRange([subject({ startMinutes: 1200, endMinutes: 1440 })]).last).toBe(24)
  })

  it('does not look at the subjects that have no hours', () => {
    expect(hourRange([subject({ startMinutes: null, endMinutes: null })])).toEqual({
      first: 7,
      last: 21,
    })
  })
})

describe('blockBox', () => {
  const range = { first: 7, last: 21 }

  it('puts a block by its hours, from the first hour', () => {
    expect(blockBox(420, 480, range)).toEqual({ top: 0, height: HOUR_HEIGHT })
    expect(blockBox(510, 630, range)).toEqual({ top: 1.5 * HOUR_HEIGHT, height: 2 * HOUR_HEIGHT })
  })

  it('does not make a block shorter than it can be read', () => {
    expect(blockBox(480, 490, range).height).toBe(MIN_BLOCK_HEIGHT)
  })
})

describe('groupByDay', () => {
  it('has the seven days, Monday first', () => {
    expect(groupByDay([]).map((column) => column.day)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('puts a subject in every one of its days, the earliest first, and apart the ones with no hours', () => {
    const late = subject({ id: 'late', days: [1, 3], startMinutes: 900, endMinutes: 960 })
    const early = subject({ id: 'early', days: [1], startMinutes: 480, endMinutes: 540 })
    const none = subject({ id: 'none', days: [3, 7], startMinutes: null, endMinutes: null })
    const columns = groupByDay([late, early, none])
    expect(columns[0]?.timed.map((item) => item.id)).toEqual(['early', 'late'])
    expect(columns[2]?.timed.map((item) => item.id)).toEqual(['late'])
    expect(columns[2]?.untimed.map((item) => item.id)).toEqual(['none'])
    expect(columns[6]?.untimed.map((item) => item.id)).toEqual(['none'])
    expect(columns[1]?.timed).toEqual([])
  })

  it('leaves out the subjects that were deleted', () => {
    const columns = groupByDay([subject({ deletedAt: 5 })])
    expect(columns.every((column) => column.timed.length === 0)).toBe(true)
  })
})

describe('writing times and days', () => {
  it('writes the time as the language does', () => {
    expect(formatMinutes(480, 'en')).toMatch(/^8:00\s?AM$/)
    expect(formatMinutes(13 * 60 + 30, 'en')).toMatch(/^1:30\s?PM$/)
    expect(formatMinutes(480, 'es')).toMatch(/8:00/)
    expect(formatMinutes(24 * 60, 'en')).toMatch(/^12:00\s?AM$/)
  })

  it('writes the name of the day as the language does', () => {
    expect(weekdayName(1, 'en', 'short')).toBe('Mon')
    expect(weekdayName(7, 'en', 'long')).toBe('Sunday')
    expect(weekdayName(1, 'es', 'long')).toBe('lunes')
    expect(weekdayName(3, 'fr', 'long')).toBe('mercredi')
  })

  it('numbers the days of the week with Monday as 1 and Sunday as 7', () => {
    expect(weekdayOf(new Date(2026, 11, 14))).toBe(1)
    expect(weekdayOf(new Date(2026, 11, 20))).toBe(7)
    expect(weekdayOf(new Date(2026, 11, 19))).toBe(6)
  })
})

describe('blockLines', () => {
  it('writes everything in a tall block', () => {
    expect(blockLines(112, true, true)).toEqual({ name: 4, time: true, place: true })
  })

  it('leaves out the place and then the time as the block gets short, and keeps the name', () => {
    expect(blockLines(56, true, true)).toEqual({ name: 1, time: true, place: false })
    expect(blockLines(30, true, true)).toEqual({ name: 1, time: false, place: false })
  })

  it('gives the lines that are free to the name', () => {
    expect(blockLines(112, false, false).name).toBe(4)
    expect(blockLines(84, true, false)).toEqual({ name: 3, time: true, place: false })
  })

  it('does not write a place or a time that the subject does not have', () => {
    expect(blockLines(112, false, true)).toEqual({ name: 4, time: false, place: true })
  })
})
