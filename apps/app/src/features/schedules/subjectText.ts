import { formatMinutes, weekdayName } from './calendarLayout'
import type { Clash } from './subject'
import type { Weekday } from './types'

// "08:30" (what a time field gives) -> 510. An empty or wrong text is no time.
export function timeToMinutes(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

// 510 -> "08:30", for a time field.
export function minutesToTime(minutes: number | null): string {
  if (minutes === null) return ''
  const hours = Math.floor(minutes / 60) % 24
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

// "Monday and Wednesday" in the language of the app.
export function listDays(days: readonly Weekday[], language: string): string {
  const names = days.map((day) => weekdayName(day, language, 'long'))
  return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(names)
}

export type ClashGroup = { name: string; days: Weekday[]; startMinutes: number; endMinutes: number }

// The clashes by subject: each subject once, with the days where it is in the way.
export function groupClashes(clashes: readonly Clash[]): ClashGroup[] {
  const groups = new Map<string, ClashGroup>()
  for (const { subject, day } of clashes) {
    const group = groups.get(subject.id) ?? {
      name: subject.name,
      days: [],
      startMinutes: subject.startMinutes ?? 0,
      endMinutes: subject.endMinutes ?? 0,
    }
    if (!group.days.includes(day)) group.days.push(day)
    group.days.sort((a, b) => a - b)
    groups.set(subject.id, group)
  }
  return [...groups.values()]
}

export function timeRange(start: number, end: number, language: string): string {
  return `${formatMinutes(start, language)} – ${formatMinutes(end, language)}`
}
