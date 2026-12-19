import { describe, expect, it } from 'vitest'
import {
  SUBJECT_COLORS,
  findClashes,
  markSubjectDeleted,
  nextSubjectColor,
  validateSubject,
} from './subject'
import type { ScheduleSubject } from './types'

function subject(overrides: Partial<ScheduleSubject> = {}): ScheduleSubject {
  return {
    id: 'a',
    scheduleId: 's',
    name: 'Psychology',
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

describe('validateSubject', () => {
  it('needs only a name and a day', () => {
    const result = validateSubject({ name: '  Math  ', days: [3] })
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Math',
        days: [3],
        kind: null,
        modality: null,
        startMinutes: null,
        endMinutes: null,
        room: '',
        teacher: '',
      },
    })
  })

  it('refuses a subject without a name or without days', () => {
    expect(validateSubject({ name: '   ', days: [1] })).toEqual({
      ok: false,
      problem: 'empty-name',
    })
    expect(validateSubject({ name: 'Math', days: [] })).toEqual({ ok: false, problem: 'no-days' })
    expect(validateSubject({ name: 'Math', days: [0, 8, 1.5] })).toEqual({
      ok: false,
      problem: 'no-days',
    })
  })

  it('gives the days without repeats, in order of the week', () => {
    const result = validateSubject({ name: 'Math', days: [5, 1, 3, 1, 9] })
    expect(result.ok && result.value.days).toEqual([1, 3, 5])
  })

  it('takes the hours as a pair, with the end after the start', () => {
    const good = validateSubject({ name: 'Math', days: [1], startMinutes: 480, endMinutes: 600 })
    expect(good.ok && [good.value.startMinutes, good.value.endMinutes]).toEqual([480, 600])
    for (const times of [
      { startMinutes: 480 },
      { endMinutes: 600 },
      { startMinutes: 480, endMinutes: null },
    ]) {
      expect(validateSubject({ name: 'Math', days: [1], ...times })).toEqual({
        ok: false,
        problem: 'incomplete-time',
      })
    }
    for (const [startMinutes, endMinutes] of [
      [600, 480],
      [600, 600],
      [-1, 60],
      [0, 1441],
      [1440, 1441],
      [480.5, 600],
    ]) {
      expect(validateSubject({ name: 'Math', days: [1], startMinutes, endMinutes })).toEqual({
        ok: false,
        problem: 'bad-time',
      })
    }
    expect(
      validateSubject({ name: 'Math', days: [1], startMinutes: 1380, endMinutes: 1440 }).ok,
    ).toBe(true)
  })

  it('keeps the kind, the modality, the room and the teacher when they are valid', () => {
    const result = validateSubject({
      name: 'Lab',
      days: [2],
      kind: 'lab',
      modality: 'virtual',
      room: ' A-201 ',
      teacher: ' Juan Pérez ',
    })
    expect(result.ok && result.value).toMatchObject({
      kind: 'lab',
      modality: 'virtual',
      room: 'A-201',
      teacher: 'Juan Pérez',
    })
    const wrong = validateSubject({
      name: 'Lab',
      days: [2],
      kind: 'party' as never,
      modality: 'maybe' as never,
    })
    expect(wrong.ok && [wrong.value.kind, wrong.value.modality]).toEqual([null, null])
  })

  it('does not accept a name, room or teacher that is too long', () => {
    const result = validateSubject({
      name: 'n'.repeat(500),
      days: [1],
      room: 'r'.repeat(500),
      teacher: 't'.repeat(500),
    })
    expect(
      result.ok && [
        result.value.name.length,
        result.value.room.length,
        result.value.teacher.length,
      ],
    ).toEqual([80, 40, 80])
  })
})

describe('findClashes', () => {
  it('finds a subject on the same day with hours that overlap', () => {
    const other = subject({ days: [1, 3], startMinutes: 540, endMinutes: 660 })
    const clashes = findClashes({ days: [3, 5], startMinutes: 600, endMinutes: 720 }, [other])
    expect(clashes).toEqual([{ subject: other, day: 3 }])
  })

  it('tells every day on which they clash', () => {
    const other = subject({ days: [1, 3, 5] })
    const clashes = findClashes({ days: [1, 3, 4], startMinutes: 500, endMinutes: 520 }, [other])
    expect(clashes.map((clash) => clash.day)).toEqual([1, 3])
  })

  it('does not clash on another day', () => {
    expect(
      findClashes({ days: [2], startMinutes: 480, endMinutes: 600 }, [subject({ days: [1] })]),
    ).toEqual([])
  })

  it('does not clash when one starts as the other ends, or is apart from it', () => {
    const other = subject({ startMinutes: 480, endMinutes: 600 })
    expect(findClashes({ days: [1], startMinutes: 600, endMinutes: 700 }, [other])).toEqual([])
    expect(findClashes({ days: [1], startMinutes: 400, endMinutes: 480 }, [other])).toEqual([])
    expect(findClashes({ days: [1], startMinutes: 700, endMinutes: 800 }, [other])).toEqual([])
  })

  it('clashes when one is inside the other, or covers it', () => {
    const other = subject({ startMinutes: 480, endMinutes: 720 })
    expect(findClashes({ days: [1], startMinutes: 540, endMinutes: 600 }, [other])).toHaveLength(1)
    expect(findClashes({ days: [1], startMinutes: 400, endMinutes: 800 }, [other])).toHaveLength(1)
  })

  it('never clashes when a subject has no hours', () => {
    const noHours = subject({ startMinutes: null, endMinutes: null })
    expect(findClashes({ days: [1], startMinutes: 480, endMinutes: 600 }, [noHours])).toEqual([])
    expect(findClashes({ days: [1], startMinutes: null, endMinutes: null }, [subject()])).toEqual(
      [],
    )
  })

  it('ignores the subjects that were deleted', () => {
    const gone = markSubjectDeleted(subject(), 5)
    expect(findClashes({ days: [1], startMinutes: 480, endMinutes: 600 }, [gone])).toEqual([])
  })
})

describe('nextSubjectColor', () => {
  it('goes through the palette one color after the other', () => {
    expect(nextSubjectColor([])).toBe(SUBJECT_COLORS[0])
    expect(nextSubjectColor([SUBJECT_COLORS[0]!])).toBe(SUBJECT_COLORS[1])
    expect(nextSubjectColor([SUBJECT_COLORS[0]!, SUBJECT_COLORS[1]!])).toBe(SUBJECT_COLORS[2])
  })

  it('starts again with the one that is used the least when all are used', () => {
    const used = [...SUBJECT_COLORS, ...SUBJECT_COLORS.slice(1)]
    expect(nextSubjectColor(used)).toBe(SUBJECT_COLORS[0])
  })

  it('has no yellow in the palette', () => {
    expect(SUBJECT_COLORS).toHaveLength(8)
    expect(new Set(SUBJECT_COLORS).size).toBe(8)
    for (const color of SUBJECT_COLORS) expect(color).toMatch(/^#[0-9a-f]{6}$/)
  })
})
