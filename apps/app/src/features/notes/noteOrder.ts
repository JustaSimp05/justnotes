import { contentToPlainText } from '../editor/content'
import type { LanguageCode } from '../../i18n/languages'
import type { NoteSort } from '../settings/settings'
import type { Note } from './types'

// The notes in the order the user chose. The list that comes in is not changed.
// With the title order, the notes with no title go last; notes that tie keep the newest first.
export function sortNotes(notes: Note[], sort: NoteSort, language: LanguageCode): Note[] {
  const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' })
  const byEdited = (a: Note, b: Note) => b.updatedAt - a.updatedAt
  const compare: Record<NoteSort, (a: Note, b: Note) => number> = {
    edited: byEdited,
    created: (a, b) => b.createdAt - a.createdAt || byEdited(a, b),
    title: (a, b) => {
      const titleA = a.title.trim()
      const titleB = b.title.trim()
      if (titleA === '' || titleB === '') {
        if (titleA === titleB) return byEdited(a, b)
        return titleA === '' ? 1 : -1
      }
      return collator.compare(titleA, titleB) || byEdited(a, b)
    },
  }
  return [...notes].sort(compare[sort])
}

const PREVIEW_LENGTH = 120

// The start of the body of a note on one line, for the list: no formatting, the blocks joined
// with a space, and cut when it is long. The title is not part of it.
export function notePreview(content: string): string {
  const text = contentToPlainText(content).replace(/\s+/g, ' ').trim()
  return text.length > PREVIEW_LENGTH ? text.slice(0, PREVIEW_LENGTH).trimEnd() + '…' : text
}

// The time of a note for the list: the hour if it is from today, the day and month if it is from
// this year, and the full date otherwise. `now` comes from outside so it can be tested.
export function formatNoteDate(timestamp: number, now: number, language: LanguageCode): string {
  const date = new Date(timestamp)
  const today = new Date(now)
  if (date.toDateString() === today.toDateString()) {
    return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(date)
  }
  if (date.getFullYear() === today.getFullYear()) {
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(date)
  }
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
