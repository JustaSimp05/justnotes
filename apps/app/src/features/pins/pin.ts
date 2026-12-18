import type { Pin } from './types'

// The pins that are on, the one nearest the top first.
export function livePins(pins: readonly Pin[]): Pin[] {
  return pins.filter((pin) => pin.deletedAt === null).sort((a, b) => b.rank - a.rank)
}

export function createPin(noteId: string, rank: number, now: number = Date.now()): Pin {
  return { noteId, rank, updatedAt: now, deletedAt: null }
}

export function unpin(pin: Pin, now: number = Date.now()): Pin {
  return { ...pin, deletedAt: now, updatedAt: now }
}

// The rank for a note that is pinned now: above all the others, so the last one pinned is first.
export function topRank(pins: readonly Pin[]): number {
  const live = livePins(pins)
  return live.length === 0 ? 0 : live[0].rank + 1
}

// What changes when the pinned note `noteId` is moved to the place `toIndex` of `ordered` (the
// pinned notes of a list, nearest the top first). Only the moved note changes, unless there is no
// room left between its new neighbours: then the whole list gets new, spaced out ranks.
// Gives back the pins that changed, or nothing when the note does not move.
export function movePin(
  ordered: readonly Pin[],
  noteId: string,
  toIndex: number,
  now: number = Date.now(),
): Pin[] {
  const from = ordered.findIndex((pin) => pin.noteId === noteId)
  if (from === -1) return []
  const target = Math.min(Math.max(toIndex, 0), ordered.length - 1)
  if (target === from) return []

  const moved = ordered[from]
  const rest = ordered.filter((pin) => pin.noteId !== noteId)
  // Between `above` (nearer the top, higher rank) and `below` once the note is placed.
  const above = rest[target - 1]
  const below = rest[target]
  const rank =
    above === undefined
      ? below.rank + 1
      : below === undefined
        ? above.rank - 1
        : (above.rank + below.rank) / 2
  const fits =
    above === undefined || below === undefined || (rank < above.rank && rank > below.rank)
  if (fits) return [{ ...moved, rank, updatedAt: now }]

  // The ranks ran out of room: the list is numbered again, from the last (0) to the first.
  const order = [...rest.slice(0, target), moved, ...rest.slice(target)]
  const changed: Pin[] = []
  order.forEach((pin, index) => {
    const spaced = order.length - 1 - index
    if (pin.rank !== spaced) changed.push({ ...pin, rank: spaced, updatedAt: now })
  })
  return changed
}

// The notes with the pinned ones first, the nearest the top first, and then all the others in the
// order they came in. The list that comes in is not changed. A pin of a note that is not in the
// list (another folder, the trash) is left out.
export function pinnedFirst<T extends { id: string }>(
  notes: readonly T[],
  pins: readonly Pin[],
): T[] {
  const byId = new Map(notes.map((note) => [note.id, note]))
  const pinned = livePins(pins).flatMap((pin) => {
    const note = byId.get(pin.noteId)
    return note ? [note] : []
  })
  const pinnedIds = new Set(pinned.map((note) => note.id))
  return [...pinned, ...notes.filter((note) => !pinnedIds.has(note.id))]
}
