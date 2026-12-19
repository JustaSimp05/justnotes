import type { ScheduleSubject, Weekday } from './types'
import { WEEKDAYS } from './types'

// The hours the calendar shows when nothing asks for more: from 7 in the morning to 9 at night.
export const DEFAULT_FIRST_HOUR = 7
export const DEFAULT_LAST_HOUR = 21

// How tall one hour is, in pixels, and the least a block is tall (so a short class stays readable).
export const HOUR_HEIGHT = 56
export const MIN_BLOCK_HEIGHT = 30

export type HourRange = { first: number; last: number }

// The hours of the calendar: the usual ones, and more when a subject starts earlier or ends later.
export function hourRange(subjects: readonly ScheduleSubject[]): HourRange {
  let first = DEFAULT_FIRST_HOUR
  let last = DEFAULT_LAST_HOUR
  for (const subject of subjects) {
    if (subject.startMinutes === null || subject.endMinutes === null) continue
    first = Math.min(first, Math.floor(subject.startMinutes / 60))
    last = Math.max(last, Math.ceil(subject.endMinutes / 60))
  }
  return { first, last }
}

export type BlockBox = { top: number; height: number }

// Where a block goes inside its day, in pixels from the first hour.
export function blockBox(startMinutes: number, endMinutes: number, range: HourRange): BlockBox {
  const top = ((startMinutes - range.first * 60) / 60) * HOUR_HEIGHT
  const height = ((endMinutes - startMinutes) / 60) * HOUR_HEIGHT
  return { top, height: Math.max(height, MIN_BLOCK_HEIGHT) }
}

// What fits in a block of a given height, in lines of text: the lines of the name, and whether the
// time and the place fit after it. The name always has at least one line.
export type BlockLines = { name: number; time: boolean; place: boolean }

export const LINE_HEIGHT = 15
const BLOCK_PADDING = 12
const MAX_NAME_LINES = 4

export function blockLines(height: number, hasTime: boolean, hasPlace: boolean): BlockLines {
  const room = Math.max(1, Math.floor((height - BLOCK_PADDING) / LINE_HEIGHT))
  const time = hasTime && room >= 2
  const place = hasPlace && room >= (time ? 3 : 2)
  const others = (time ? 1 : 0) + (place ? 1 : 0)
  return { name: Math.max(1, Math.min(MAX_NAME_LINES, room - others)), time, place }
}

export type DayColumn = {
  day: Weekday
  // The subjects with hours, the earliest first.
  timed: ScheduleSubject[]
  // The ones with no hours, in the order they were made.
  untimed: ScheduleSubject[]
}

// The subjects of each day of the week.
export function groupByDay(subjects: readonly ScheduleSubject[]): DayColumn[] {
  return WEEKDAYS.map((day) => {
    const ofDay = subjects.filter(
      (subject) => subject.deletedAt === null && subject.days.includes(day),
    )
    return {
      day,
      timed: ofDay
        .filter((subject) => subject.startMinutes !== null && subject.endMinutes !== null)
        .sort((a, b) => (a.startMinutes ?? 0) - (b.startMinutes ?? 0)),
      untimed: ofDay.filter((subject) => subject.startMinutes === null),
    }
  })
}

// 480 -> "8:00 AM" or "08:00", as the language of the app writes the time.
export function formatMinutes(minutes: number, language: string): string {
  // Midnight at the end of the day is 24:00, which a clock writes as 0:00.
  const wrapped = minutes % (24 * 60)
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(wrapped / 60), wrapped % 60))
  return new Intl.DateTimeFormat(language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date)
}

// "Mon" or "Lun", as the language of the app writes it. The 1st of January 2024 was a Monday.
export function weekdayName(day: Weekday, language: string, style: 'short' | 'long'): string {
  return new Intl.DateTimeFormat(language, { weekday: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, day)),
  )
}

// The day of the week of a date, with Monday as 1 and Sunday as 7.
export function weekdayOf(date: Date): Weekday {
  const day = date.getDay()
  return (day === 0 ? 7 : day) as Weekday
}
