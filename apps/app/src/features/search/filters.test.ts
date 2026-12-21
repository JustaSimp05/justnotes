import { describe, expect, it } from 'vitest'
import type { Note } from '../notes/types'
import { activeFilterCount, applyFilters, dateWindow, narrowsList, noFilters } from './filters'
import type { FilterContext, SearchFilters } from './filters'

function note(id: string, extra: Partial<Note> = {}): Note {
  return {
    id,
    title: id,
    content: '',
    folderId: null,
    tagIds: [],
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...extra,
  } as Note
}

// 15 June 2026, noon, on this device.
const NOW = new Date(2026, 5, 15, 12).getTime()
const day = (d: number, h = 12) => new Date(2026, 5, d, h).getTime()

const context: FilterContext = {
  now: NOW,
  folderIds: new Set(['work', 'classes']),
  withImageIds: new Set(['pic']),
  pinnedIds: new Set(['pin']),
}

const on = (changes: Partial<SearchFilters>): SearchFilters => ({ ...noFilters, ...changes })
const ids = (notes: Note[]) => notes.map((item) => item.id)

describe('applyFilters', () => {
  const notes = [note('a'), note('pic'), note('pin')]

  it('lets everything through when no filter is on', () => {
    expect(ids(applyFilters(notes, noFilters, context))).toEqual(['a', 'pic', 'pin'])
  })

  it('keeps only the notes with pictures', () => {
    expect(ids(applyFilters(notes, on({ withImages: true }), context))).toEqual(['pic'])
  })

  it('keeps only the pinned notes', () => {
    expect(ids(applyFilters(notes, on({ pinnedOnly: true }), context))).toEqual(['pin'])
  })

  it('keeps only the notes of the open folder and the folders inside it', () => {
    const list = [
      note('in', { folderId: 'work' }),
      note('deep', { folderId: 'classes' }),
      note('out', { folderId: 'home' }),
      note('loose'),
    ]
    expect(ids(applyFilters(list, on({ inFolder: true }), context))).toEqual(['in', 'deep'])
  })

  it('ignores "only this folder" when no folder is open', () => {
    const list = [note('x', { folderId: 'home' }), note('loose')]
    expect(
      ids(applyFilters(list, on({ inFolder: true }), { ...context, folderIds: null })),
    ).toEqual(['x', 'loose'])
  })

  it('combines the filters: a note has to pass all of them', () => {
    const list = [note('pic', { folderId: 'work' }), note('pin', { folderId: 'work' })]
    expect(ids(applyFilters(list, on({ inFolder: true, withImages: true }), context))).toEqual([
      'pic',
    ])
  })
})

describe('dates', () => {
  const list = [
    note('today', { updatedAt: day(15, 1), createdAt: day(1) }),
    note('three', { updatedAt: day(12), createdAt: day(2) }),
    note('nine', { updatedAt: day(6, 0), createdAt: day(3) }),
    note('old', { updatedAt: new Date(2026, 4, 1).getTime(), createdAt: day(4) }),
  ]

  it('today starts at midnight of this device', () => {
    expect(ids(applyFilters(list, on({ datePreset: 'today' }), context))).toEqual(['today'])
  })

  it('the last 7 days count today and the 6 before', () => {
    expect(ids(applyFilters(list, on({ datePreset: 'week' }), context))).toEqual(['today', 'three'])
  })

  it('the last 30 days', () => {
    expect(ids(applyFilters(list, on({ datePreset: 'month' }), context))).toEqual([
      'today',
      'three',
      'nine',
    ])
  })

  it('can look at the day a note was created instead of the last edit', () => {
    const filters = on({ datePreset: 'week', dateField: 'createdAt' })
    expect(ids(applyFilters(list, filters, context))).toEqual([])
  })

  it('a custom range includes the first and the last day whole', () => {
    const filters = on({ datePreset: 'custom', from: '2026-06-06', to: '2026-06-12' })
    expect(ids(applyFilters(list, filters, context))).toEqual(['three', 'nine'])
  })

  it('a custom range can have only one limit', () => {
    expect(
      ids(applyFilters(list, on({ datePreset: 'custom', from: '2026-06-12' }), context)),
    ).toEqual(['today', 'three'])
    expect(
      ids(applyFilters(list, on({ datePreset: 'custom', to: '2026-05-31' }), context)),
    ).toEqual(['old'])
  })

  it('an empty or wrong custom range lets everything through', () => {
    expect(dateWindow(on({ datePreset: 'custom', from: 'x', to: '' }), NOW)).toEqual({
      from: null,
      to: null,
    })
  })
})

describe('counting filters', () => {
  it('counts each filter once, the date as one', () => {
    expect(activeFilterCount(noFilters, true)).toBe(0)
    const all = on({
      inFolder: true,
      titleOnly: true,
      withImages: true,
      pinnedOnly: true,
      datePreset: 'week',
    })
    expect(activeFilterCount(all, true)).toBe(5)
  })

  it('does not count "only this folder" when there is no open folder', () => {
    expect(activeFilterCount(on({ inFolder: true }), false)).toBe(0)
  })

  it('"title only" does not narrow the list by itself', () => {
    expect(narrowsList(on({ titleOnly: true }), true)).toBe(false)
    expect(narrowsList(on({ pinnedOnly: true }), true)).toBe(true)
  })
})
