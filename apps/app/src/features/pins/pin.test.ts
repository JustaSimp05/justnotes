import { describe, expect, it } from 'vitest'
import { createPin, livePins, movePin, pinnedFirst, topRank, unpin } from './pin'
import type { Pin } from './types'

const pin = (noteId: string, rank: number): Pin => createPin(noteId, rank, 1)
const ids = (pins: Pin[]) => pins.map((p) => p.noteId)

describe('livePins', () => {
  it('leaves out the pins that were taken off and puts the highest rank first', () => {
    const pins = [pin('a', 1), unpin(pin('b', 5), 9), pin('c', 3)]
    expect(ids(livePins(pins))).toEqual(['c', 'a'])
  })
})

describe('topRank', () => {
  it('is 0 for the first pin and above the others after that', () => {
    expect(topRank([])).toBe(0)
    expect(topRank([pin('a', 4), pin('b', 2)])).toBe(5)
  })

  it('does not count a pin that was taken off', () => {
    expect(topRank([unpin(pin('a', 9), 5), pin('b', 2)])).toBe(3)
  })
})

describe('createPin and unpin', () => {
  it('makes a pin that is on, and takes it off keeping the note and the rank', () => {
    const created = createPin('n', 2, 100)
    expect(created).toEqual({ noteId: 'n', rank: 2, updatedAt: 100, deletedAt: null })
    expect(unpin(created, 200)).toEqual({ noteId: 'n', rank: 2, updatedAt: 200, deletedAt: 200 })
  })
})

describe('movePin', () => {
  const list = [pin('a', 3), pin('b', 2), pin('c', 1)]

  it('moves a note to the top changing only that note', () => {
    const changed = movePin(list, 'c', 0, 50)
    expect(changed).toEqual([{ noteId: 'c', rank: 4, updatedAt: 50, deletedAt: null }])
  })

  it('moves a note to the end changing only that note', () => {
    const changed = movePin(list, 'a', 2, 50)
    expect(changed).toEqual([{ noteId: 'a', rank: 0, updatedAt: 50, deletedAt: null }])
  })

  it('puts a note between two others with a rank in the middle', () => {
    const changed = movePin(list, 'c', 1, 50)
    expect(changed).toEqual([{ noteId: 'c', rank: 2.5, updatedAt: 50, deletedAt: null }])
    const after = livePins(list.map((p) => changed.find((c) => c.noteId === p.noteId) ?? p))
    expect(ids(after)).toEqual(['a', 'c', 'b'])
  })

  it('does nothing when the note stays where it is, or is not in the list', () => {
    expect(movePin(list, 'b', 1)).toEqual([])
    expect(movePin(list, 'zzz', 0)).toEqual([])
  })

  it('takes a place outside the list as the nearest end', () => {
    expect(ids(movePin(list, 'b', 99))).toEqual(['b'])
    expect(movePin(list, 'b', 99)[0].rank).toBe(0)
    expect(movePin(list, 'b', -4)[0].rank).toBe(4)
  })

  it('numbers the list again when there is no room left between two ranks', () => {
    const tight = [pin('a', 1), pin('b', 1 - Number.EPSILON), pin('c', 0)]
    const changed = movePin(tight, 'c', 1, 50)
    const result = livePins(tight.map((p) => changed.find((c) => c.noteId === p.noteId) ?? p))
    expect(ids(result)).toEqual(['a', 'c', 'b'])
    expect(new Set(result.map((p) => p.rank)).size).toBe(3)
  })

  it('does not change the list that comes in', () => {
    const copy = JSON.parse(JSON.stringify(list))
    movePin(list, 'c', 0, 50)
    expect(list).toEqual(copy)
  })
})

describe('pinnedFirst', () => {
  const notes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]

  it('puts the pinned notes first, nearest the top first, and the rest as they were', () => {
    const pins = [pin('d', 1), pin('b', 2)]
    expect(pinnedFirst(notes, pins).map((note) => note.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('leaves out pins that were taken off and pins of notes that are not in the list', () => {
    const pins = [unpin(pin('a', 9), 5), pin('zzz', 8), pin('c', 1)]
    expect(pinnedFirst(notes, pins).map((note) => note.id)).toEqual(['c', 'a', 'b', 'd'])
  })

  it('gives the same list when nothing is pinned, without changing the one that came in', () => {
    const copy = [...notes]
    expect(pinnedFirst(notes, [])).toEqual(notes)
    expect(notes).toEqual(copy)
  })
})
