import { db } from '../notes/db'
import { getNote } from '../notes/storage'
import { createPin, livePins, movePin, topRank, unpin } from './pin'
import { recordChange } from '../sync/pending'
import { getPin, savePin } from './storage'

// Pins a note: it goes to the top of the pinned ones. A note in the trash cannot be pinned, and a
// note that is pinned already stays where it is. Gives false when nothing was pinned.
export async function pinNote(noteId: string, now: number = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.notes, db.pins, db.pending, async () => {
    const note = await getNote(noteId)
    if (!note || note.deletedAt !== null) return false
    const existing = await getPin(noteId)
    if (existing && existing.deletedAt === null) return false
    const rank = topRank(await db.pins.toArray())
    await savePin(createPin(noteId, rank, now))
    await recordChange('pin', noteId, now)
    return true
  })
}

// Takes the pin off a note. A note that is not pinned stays as it is.
export async function unpinNote(noteId: string, now: number = Date.now()): Promise<boolean> {
  return db.transaction('rw', db.pins, db.pending, async () => {
    const pin = await getPin(noteId)
    if (!pin || pin.deletedAt !== null) return false
    await savePin(unpin(pin, now))
    await recordChange('pin', noteId, now)
    return true
  })
}

// Moves a pinned note to another place among the pinned notes of a list. `orderedNoteIds` are the
// pinned notes of that list as they are shown, and `toIndex` the place the note goes to. Nothing
// outside that list is touched. Gives how many pins changed.
export async function movePinnedNote(
  orderedNoteIds: readonly string[],
  noteId: string,
  toIndex: number,
  now: number = Date.now(),
): Promise<number> {
  return db.transaction('rw', db.pins, db.pending, async () => {
    const pins = await db.pins.bulkGet([...orderedNoteIds])
    const ordered = livePins(pins.filter((pin) => pin !== undefined))
    // The list is the one that is shown, but the ranks are the ones that are kept.
    const changed = movePin(ordered, noteId, toIndex, now)
    for (const pin of changed) {
      await savePin(pin)
      await recordChange('pin', pin.noteId, now)
    }
    return changed.length
  })
}
