import type { Note } from '../notes/types'

// The filters of the search. They work on this device with no internet, and they combine: a note
// has to pass every filter that is on. They are not saved; closing the app clears them.

export type DateField = 'updatedAt' | 'createdAt'
export type DatePreset = 'any' | 'today' | 'week' | 'month' | 'custom'

export type SearchFilters = {
  // Only the notes of the open folder and the folders inside it.
  inFolder: boolean
  // Look for the words only in the title, not in the text.
  titleOnly: boolean
  // Only notes that have at least one picture.
  withImages: boolean
  // Only notes that are pinned.
  pinnedOnly: boolean
  // Which date the date filter looks at.
  dateField: DateField
  datePreset: DatePreset
  // The limits of a custom range, as the date inputs give them (YYYY-MM-DD). Either can be empty.
  from: string
  to: string
}

export const noFilters: SearchFilters = {
  inFolder: false,
  titleOnly: false,
  withImages: false,
  pinnedOnly: false,
  dateField: 'updatedAt',
  datePreset: 'any',
  from: '',
  to: '',
}

const DAY = 24 * 60 * 60 * 1000

function startOfDay(time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

// A date typed as YYYY-MM-DD, as the first moment of that day on this device. Null if it is empty
// or not a date.
function parseDay(text: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return null
  const time = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime()
  return Number.isNaN(time) ? null : time
}

// The moments a date filter lets through: from (included) to (excluded). Null means no limit.
export function dateWindow(
  filters: Pick<SearchFilters, 'datePreset' | 'from' | 'to'>,
  now: number,
): { from: number | null; to: number | null } {
  switch (filters.datePreset) {
    case 'any':
      return { from: null, to: null }
    case 'today':
      return { from: startOfDay(now), to: null }
    // The last 7 or 30 days, counting today.
    case 'week':
      return { from: startOfDay(now) - 6 * DAY, to: null }
    case 'month':
      return { from: startOfDay(now) - 29 * DAY, to: null }
    case 'custom': {
      const from = parseDay(filters.from)
      const last = parseDay(filters.to)
      // The last day is included whole: the window ends when the next one starts.
      const to = last === null ? null : new Date(last).setDate(new Date(last).getDate() + 1)
      return { from, to }
    }
  }
}

// How many filters are on, to tell the user. The date counts as one, whichever way it is set.
export function activeFilterCount(filters: SearchFilters, hasOpenFolder: boolean): number {
  const window = dateWindow(filters, 0)
  return (
    (filters.inFolder && hasOpenFolder ? 1 : 0) +
    (filters.titleOnly ? 1 : 0) +
    (filters.withImages ? 1 : 0) +
    (filters.pinnedOnly ? 1 : 0) +
    (window.from !== null || window.to !== null ? 1 : 0)
  )
}

// Whether any filter that narrows the list is on. "Title only" does not narrow the list by
// itself: it changes how a search looks.
export function narrowsList(filters: SearchFilters, hasOpenFolder: boolean): boolean {
  return activeFilterCount({ ...filters, titleOnly: false }, hasOpenFolder) > 0
}

export type FilterContext = {
  now: number
  // The ids of the open folder and the ones inside it, or null when no folder is open.
  folderIds: ReadonlySet<string> | null
  // The notes that have a picture.
  withImageIds: ReadonlySet<string>
  pinnedIds: ReadonlySet<string>
}

// The notes that pass the filters, in the order they came.
export function applyFilters(
  notes: readonly Note[],
  filters: SearchFilters,
  context: FilterContext,
): Note[] {
  const { from, to } = dateWindow(filters, context.now)
  const folderIds = filters.inFolder ? context.folderIds : null
  return notes.filter((note) => {
    if (folderIds !== null && (note.folderId === null || !folderIds.has(note.folderId))) {
      return false
    }
    if (filters.withImages && !context.withImageIds.has(note.id)) return false
    if (filters.pinnedOnly && !context.pinnedIds.has(note.id)) return false
    const date = note[filters.dateField]
    if (from !== null && date < from) return false
    if (to !== null && date >= to) return false
    return true
  })
}
