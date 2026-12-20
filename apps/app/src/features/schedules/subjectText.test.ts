import { describe, expect, it } from 'vitest'
import { groupClashes, listDays, minutesToTime, timeRange, timeToMinutes } from './subjectText'
import type { Clash } from './subject'
import type { ScheduleSubject } from './types'

function subject(id: string, name: string, start: number, end: number): ScheduleSubject {
  return {
    id,
    scheduleId: 's',
    name,
    days: [1],
    kind: null,
    modality: null,
    startMinutes: start,
    endMinutes: end,
    room: '',
    teacher: '',
    color: '#2563eb',
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  }
}

describe('times of a time field', () => {
  it('turns the text into minutes and back', () => {
    expect(timeToMinutes('08:30')).toBe(510)
    expect(timeToMinutes('8:05')).toBe(485)
    expect(timeToMinutes('23:59')).toBe(1439)
    expect(minutesToTime(510)).toBe('08:30')
    expect(minutesToTime(0)).toBe('00:00')
    expect(minutesToTime(null)).toBe('')
  })

  it('takes an empty or wrong text as no time', () => {
    for (const text of ['', ' ', 'abc', '24:00', '10:75', '10']) {
      expect(timeToMinutes(text)).toBeNull()
    }
  })
})

describe('writing days and hours', () => {
  it('joins the days as the language does', () => {
    expect(listDays([1, 3], 'en')).toBe('Monday and Wednesday')
    expect(listDays([1, 3, 5], 'en')).toBe('Monday, Wednesday, and Friday')
    expect(listDays([2], 'es')).toBe('martes')
  })

  it('writes a range of hours', () => {
    expect(timeRange(480, 600, 'en')).toMatch(/^8:00\s?AM – 10:00\s?AM$/)
  })
})

describe('groupClashes', () => {
  it('says each subject once, with all the days where it is in the way', () => {
    const math = subject('m', 'Math', 480, 600)
    const art = subject('a', 'Art', 540, 660)
    const clashes: Clash[] = [
      { subject: math, day: 3 },
      { subject: art, day: 1 },
      { subject: math, day: 1 },
    ]
    expect(groupClashes(clashes)).toEqual([
      { name: 'Math', days: [1, 3], startMinutes: 480, endMinutes: 600 },
      { name: 'Art', days: [1], startMinutes: 540, endMinutes: 660 },
    ])
  })
})
